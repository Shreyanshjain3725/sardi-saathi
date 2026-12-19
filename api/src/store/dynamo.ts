import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  BatchWriteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  ScanCommand,
  TransactWriteCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import {
  ActivityEvent,
  ApiResult,
  Bundle,
  BundleStatus,
  CollectionPoint,
  ItemType,
  Run,
  Shelter,
  SystemMeta,
  Volunteer,
  emptyNeeds,
} from '@sardi-saathi/shared';
import {
  ConditionalConflictError,
  DeliverTransactionInput,
  DeliverTransactionResult,
  NotFoundError,
  Store,
  StoreData,
} from './types.js';

const META_KEY = { PK: 'META#SYSTEM', SK: 'META#SYSTEM' };
const LEDGER_KEY = { PK: 'LEDGER#TOTALS', SK: 'LEDGER#TOTALS' };

function stripKeys<T extends Record<string, unknown>>(item: T): Omit<T, 'PK' | 'SK' | 'entityType'> {
  const { PK: _pk, SK: _sk, entityType: _et, ...rest } = item;
  return rest;
}

function isConditionalFailure(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const name = (err as { name?: string }).name;
  return (
    name === 'ConditionalCheckFailedException' ||
    name === 'TransactionCanceledException'
  );
}

/**
 * Single-table DynamoDB Store using conditional UpdateItem and TransactWriteItems.
 * Key layout:
 * - META#SYSTEM / META#SYSTEM
 * - LEDGER#TOTALS / LEDGER#TOTALS
 * - POINT#<id> / POINT#<id>
 * - SHELTER#<id> / SHELTER#<id>
 * - BUNDLE#<id> / BUNDLE#<id>
 * - RUN#<id> / RUN#<id>
 * - VOL#<id> / VOL#<id>
 * - EVENT#<createdAt>#<id> / EVENT#<id>   (TTL: 7 days)
 * - IDEMP#<requestId> / IDEMP#<requestId> (TTL: 24 hours)
 */
export class DynamoStore implements Store {
  readonly kind = 'dynamo' as const;
  private readonly doc: DynamoDBDocumentClient;
  private readonly tableName: string;

  constructor(tableName: string, region?: string) {
    this.tableName = tableName;
    const client = new DynamoDBClient({ region: region || process.env.AWS_REGION || 'ap-south-1' });
    this.doc = DynamoDBDocumentClient.from(client, {
      marshallOptions: { removeUndefinedValues: true },
    });
  }

  async hasSeedData(): Promise<boolean> {
    const res = await this.doc.send(
      new GetCommand({ TableName: this.tableName, Key: META_KEY })
    );
    return Boolean(res.Item);
  }

  async replaceAll(data: StoreData): Promise<void> {
    // Delete existing items (small demo table)
    const scanRes = await this.scanAllItems();
    const deleteRequests = scanRes.map((it) => ({
      DeleteRequest: { Key: { PK: it.PK, SK: it.SK } },
    }));
    await this.batchWriteChunks(deleteRequests);

    const putItems: Array<Record<string, unknown>> = [
      { ...META_KEY, entityType: 'META', ...data.meta },
      { ...LEDGER_KEY, entityType: 'LEDGER', totals: data.loggedTotals },
      ...data.collectionPoints.map((p) => ({
        PK: `POINT#${p.id}`,
        SK: `POINT#${p.id}`,
        entityType: 'POINT',
        ...p,
      })),
      ...data.shelters.map((s) => ({
        PK: `SHELTER#${s.id}`,
        SK: `SHELTER#${s.id}`,
        entityType: 'SHELTER',
        ...s,
      })),
      ...data.bundles.map((b) => ({
        PK: `BUNDLE#${b.id}`,
        SK: `BUNDLE#${b.id}`,
        entityType: 'BUNDLE',
        ...b,
      })),
      ...data.runs.map((r) => ({
        PK: `RUN#${r.id}`,
        SK: `RUN#${r.id}`,
        entityType: 'RUN',
        ...r,
      })),
      ...data.volunteers.map((v) => ({
        PK: `VOL#${v.id}`,
        SK: `VOL#${v.id}`,
        entityType: 'VOL',
        ...v,
      })),
      ...data.events.map((e) => ({
        PK: `EVENT#${e.createdAt}#${e.id}`,
        SK: `EVENT#${e.id}`,
        entityType: 'EVENT',
        ...e,
      })),
    ];

    const putRequests = putItems.map((Item) => ({ PutRequest: { Item } }));
    await this.batchWriteChunks(putRequests);
  }

  async readAll(): Promise<StoreData> {
    const items = await this.scanAllItems();
    let meta: SystemMeta | null = null;
    let loggedTotals: Record<ItemType, number> = emptyNeeds();
    const collectionPoints: CollectionPoint[] = [];
    const shelters: Shelter[] = [];
    const bundles: Bundle[] = [];
    const runs: Run[] = [];
    const volunteers: Volunteer[] = [];
    const events: ActivityEvent[] = [];

    for (const raw of items) {
      const entityType = raw.entityType as string;
      const clean = stripKeys(raw);
      if (entityType === 'META') meta = clean as unknown as SystemMeta;
      else if (entityType === 'LEDGER') loggedTotals = (clean.totals as Record<ItemType, number>) || emptyNeeds();
      else if (entityType === 'POINT') collectionPoints.push(clean as unknown as CollectionPoint);
      else if (entityType === 'SHELTER') shelters.push(clean as unknown as Shelter);
      else if (entityType === 'BUNDLE') bundles.push(clean as unknown as Bundle);
      else if (entityType === 'RUN') runs.push(clean as unknown as Run);
      else if (entityType === 'VOL') volunteers.push(clean as unknown as Volunteer);
      else if (entityType === 'EVENT') events.push(clean as unknown as ActivityEvent);
    }

    if (!meta) throw new NotFoundError('DynamoDB table has not been seeded yet');
    // Sort Scan results deterministically so UI order never flickers across 4s polls
    const SHELTER_ORDER = ['sh-yamuna', 'sh-nizam', 'sh-aiims', 'sh-anand', 'sh-kalkaji'];
    collectionPoints.sort((a, b) => a.id.localeCompare(b.id));
    shelters.sort((a, b) => {
      const ia = SHELTER_ORDER.indexOf(a.id);
      const ib = SHELTER_ORDER.indexOf(b.id);
      if (ia !== -1 && ib !== -1) return ia - ib;
      return a.id.localeCompare(b.id);
    });
    bundles.sort((a, b) => a.id.localeCompare(b.id));
    runs.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    volunteers.sort((a, b) => a.id.localeCompare(b.id));
    events.sort((a, b) => a.createdAt.localeCompare(b.createdAt));

    return {
      meta,
      loggedTotals,
      collectionPoints,
      shelters,
      bundles,
      runs,
      volunteers,
      events: events.slice(-120),
    };
  }

  async getBundle(id: string): Promise<Bundle | null> {
    const res = await this.doc.send(
      new GetCommand({ TableName: this.tableName, Key: { PK: `BUNDLE#${id}`, SK: `BUNDLE#${id}` } })
    );
    return res.Item ? (stripKeys(res.Item) as unknown as Bundle) : null;
  }

  async getShelter(id: string): Promise<Shelter | null> {
    const res = await this.doc.send(
      new GetCommand({ TableName: this.tableName, Key: { PK: `SHELTER#${id}`, SK: `SHELTER#${id}` } })
    );
    return res.Item ? (stripKeys(res.Item) as unknown as Shelter) : null;
  }

  async getRun(id: string): Promise<Run | null> {
    const res = await this.doc.send(
      new GetCommand({ TableName: this.tableName, Key: { PK: `RUN#${id}`, SK: `RUN#${id}` } })
    );
    return res.Item ? (stripKeys(res.Item) as unknown as Run) : null;
  }

  async getMeta(): Promise<SystemMeta> {
    const res = await this.doc.send(
      new GetCommand({ TableName: this.tableName, Key: META_KEY })
    );
    if (!res.Item) throw new NotFoundError('Meta not found');
    return stripKeys(res.Item) as unknown as SystemMeta;
  }

  async conditionalUpdateBundle(
    id: string,
    expectedStatuses: BundleStatus[],
    expectedVersion: number,
    patch: Partial<Bundle>
  ): Promise<Bundle> {
    const exprNames: Record<string, string> = { '#st': 'status', '#ver': 'version' };
    const exprValues: Record<string, unknown> = { ':expectedVer': expectedVersion, ':one': 1 };

    const statusPlaceholders = expectedStatuses.map((s, idx) => {
      const key = `:st${idx}`;
      exprValues[key] = s;
      return key;
    });

    const sets: string[] = ['#ver = #ver + :one'];
    let fieldIdx = 0;
    for (const [k, v] of Object.entries(patch)) {
      if (k === 'id' || k === 'version') continue;
      const nk = `#f${fieldIdx}`;
      const vk = `:v${fieldIdx}`;
      exprNames[nk] = k;
      exprValues[vk] = v;
      sets.push(`${nk} = ${vk}`);
      fieldIdx += 1;
    }

    try {
      const res = await this.doc.send(
        new UpdateCommand({
          TableName: this.tableName,
          Key: { PK: `BUNDLE#${id}`, SK: `BUNDLE#${id}` },
          ConditionExpression: `attribute_exists(PK) AND #ver = :expectedVer AND #st IN (${statusPlaceholders.join(', ')})`,
          UpdateExpression: `SET ${sets.join(', ')}`,
          ExpressionAttributeNames: exprNames,
          ExpressionAttributeValues: exprValues,
          ReturnValues: 'ALL_NEW',
        })
      );
      await this.bumpStateVersion();
      return stripKeys(res.Attributes!) as unknown as Bundle;
    } catch (err) {
      if (isConditionalFailure(err)) {
        throw new ConditionalConflictError(`Bundle ${id} conditional write failed`);
      }
      throw err;
    }
  }

  async logNewBundle(bundle: Bundle, event: ActivityEvent): Promise<Bundle> {
    await this.doc.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Put: {
              TableName: this.tableName,
              Item: { PK: `BUNDLE#${bundle.id}`, SK: `BUNDLE#${bundle.id}`, entityType: 'BUNDLE', ...bundle },
              ConditionExpression: 'attribute_not_exists(PK)',
            },
          },
          {
            Update: {
              TableName: this.tableName,
              Key: LEDGER_KEY,
              UpdateExpression: 'ADD #totals.#item :qty',
              ExpressionAttributeNames: { '#totals': 'totals', '#item': bundle.itemType },
              ExpressionAttributeValues: { ':qty': bundle.qty },
            },
          },
          {
            Put: {
              TableName: this.tableName,
              Item: {
                PK: `EVENT#${event.createdAt}#${event.id}`,
                SK: `EVENT#${event.id}`,
                entityType: 'EVENT',
                ...event,
              },
            },
          },
        ],
      })
    );
    await this.bumpStateVersion();
    return bundle;
  }

  async conditionalUpdateShelterNeeds(
    id: string,
    expectedNeedsVersion: number,
    needs: Record<ItemType, number>,
    event: ActivityEvent
  ): Promise<Shelter> {
    try {
      const res = await this.doc.send(
        new UpdateCommand({
          TableName: this.tableName,
          Key: { PK: `SHELTER#${id}`, SK: `SHELTER#${id}` },
          ConditionExpression: 'attribute_exists(PK) AND needsVersion = :expected',
          UpdateExpression: 'SET needs = :needs, needsVersion = needsVersion + :one',
          ExpressionAttributeValues: {
            ':expected': expectedNeedsVersion,
            ':needs': needs,
            ':one': 1,
          },
          ReturnValues: 'ALL_NEW',
        })
      );
      await this.appendEvent(event);
      return stripKeys(res.Attributes!) as unknown as Shelter;
    } catch (err) {
      if (isConditionalFailure(err)) {
        throw new ConditionalConflictError(`Shelter ${id} needsVersion mismatch`);
      }
      throw err;
    }
  }

  async transactDeliver(input: DeliverTransactionInput): Promise<DeliverTransactionResult> {
    const bundle = await this.getBundle(input.bundleId);
    const shelter = await this.getShelter(input.shelterId);
    if (!bundle) throw new NotFoundError(`Bundle ${input.bundleId} not found`);
    if (!shelter) throw new NotFoundError(`Shelter ${input.shelterId} not found`);

    const transactItems: Array<Record<string, unknown>> = [
      {
        Update: {
          TableName: this.tableName,
          Key: { PK: `BUNDLE#${bundle.id}`, SK: `BUNDLE#${bundle.id}` },
          ConditionExpression: 'attribute_exists(PK) AND #ver = :bver AND #st = :bst',
          UpdateExpression:
            'SET #st = :delivered, qty = :dqty, deliveredBy = :actor, deliveredAt = :now, destinationShelterId = :sid, updatedAt = :now, #ver = #ver + :one',
          ExpressionAttributeNames: { '#ver': 'version', '#st': 'status' },
          ExpressionAttributeValues: {
            ':bver': input.expectedBundleVersion,
            ':bst': input.expectedBundleStatus,
            ':delivered': 'DELIVERED',
            ':dqty': input.deliverQty,
            ':actor': input.actorName,
            ':now': input.nowIso,
            ':sid': shelter.id,
            ':one': 1,
          },
        },
      },
      {
        Update: {
          TableName: this.tableName,
          Key: { PK: `SHELTER#${shelter.id}`, SK: `SHELTER#${shelter.id}` },
          ConditionExpression: 'attribute_exists(PK) AND needs.#item >= :dqty',
          UpdateExpression:
            'SET needs.#item = needs.#item - :dqty, deliveredTonight.#item = deliveredTonight.#item + :dqty, needsVersion = needsVersion + :one, lastDeliveredAt = :now',
          ExpressionAttributeNames: { '#item': bundle.itemType },
          ExpressionAttributeValues: {
            ':dqty': input.deliverQty,
            ':one': 1,
            ':now': input.nowIso,
          },
        },
      },
    ];

    if (input.splitChild) {
      transactItems.push({
        Put: {
          TableName: this.tableName,
          Item: {
            PK: `BUNDLE#${input.splitChild.id}`,
            SK: `BUNDLE#${input.splitChild.id}`,
            entityType: 'BUNDLE',
            ...input.splitChild,
          },
          ConditionExpression: 'attribute_not_exists(PK)',
        },
      });
    }

    for (const ev of input.events) {
      transactItems.push({
        Put: {
          TableName: this.tableName,
          Item: {
            PK: `EVENT#${ev.createdAt}#${ev.id}`,
            SK: `EVENT#${ev.id}`,
            entityType: 'EVENT',
            ...ev,
          },
        },
      });
    }

    try {
      await this.doc.send(
        new TransactWriteCommand({
          TransactItems: transactItems as NonNullable<
            ConstructorParameters<typeof TransactWriteCommand>[0]['TransactItems']
          >,
        })
      );
      await this.bumpStateVersion();
    } catch (err) {
      if (isConditionalFailure(err)) {
        throw new ConditionalConflictError('Delivery transaction failed condition check');
      }
      throw err;
    }

    const updatedBundle = await this.getBundle(input.bundleId);
    const updatedShelter = await this.getShelter(input.shelterId);
    return {
      deliveredBundle: updatedBundle!,
      splitChild: input.splitChild,
      updatedShelter: updatedShelter!,
    };
  }

  async putRun(run: Run): Promise<void> {
    await this.doc.send(
      new PutCommand({
        TableName: this.tableName,
        Item: { PK: `RUN#${run.id}`, SK: `RUN#${run.id}`, entityType: 'RUN', ...run },
      })
    );
    await this.bumpStateVersion();
  }

  async putVolunteer(volunteer: Volunteer): Promise<void> {
    await this.doc.send(
      new PutCommand({
        TableName: this.tableName,
        Item: { PK: `VOL#${volunteer.id}`, SK: `VOL#${volunteer.id}`, entityType: 'VOL', ...volunteer },
      })
    );
    await this.bumpStateVersion();
  }

  async appendEvent(event: ActivityEvent): Promise<void> {
    await this.doc.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `EVENT#${event.createdAt}#${event.id}`,
          SK: `EVENT#${event.id}`,
          entityType: 'EVENT',
          ...event,
        },
      })
    );
    await this.bumpStateVersion();
  }

  async updateMeta(
    patch: Partial<SystemMeta> & { bumpCollisions?: number; bumpFrayed?: number }
  ): Promise<SystemMeta> {
    const { bumpCollisions = 0, bumpFrayed = 0, ...rest } = patch;
    const exprNames: Record<string, string> = {};
    const exprValues: Record<string, unknown> = {
      ':one': 1,
      ':coll': bumpCollisions,
      ':fray': bumpFrayed,
    };
    const sets: string[] = [
      'stateVersion = stateVersion + :one',
      'collisionsCaught = collisionsCaught + :coll',
      'frayedCount = frayedCount + :fray',
    ];
    let i = 0;
    for (const [k, v] of Object.entries(rest)) {
      if (k === 'stateVersion' || k === 'collisionsCaught' || k === 'frayedCount') continue;
      exprNames[`#m${i}`] = k;
      exprValues[`:m${i}`] = v;
      sets.push(`#m${i} = :m${i}`);
      i += 1;
    }

    const res = await this.doc.send(
      new UpdateCommand({
        TableName: this.tableName,
        Key: META_KEY,
        UpdateExpression: `SET ${sets.join(', ')}`,
        ExpressionAttributeNames: Object.keys(exprNames).length ? exprNames : undefined,
        ExpressionAttributeValues: exprValues,
        ReturnValues: 'ALL_NEW',
      })
    );
    return stripKeys(res.Attributes!) as unknown as SystemMeta;
  }

  async getIdempotent(requestId: string): Promise<ApiResult | null> {
    const res = await this.doc.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { PK: `IDEMP#${requestId}`, SK: `IDEMP#${requestId}` },
      })
    );
    if (!res.Item) return null;
    if (res.Item.ttl && Date.now() / 1000 > (res.Item.ttl as number)) return null;
    return res.Item.result as ApiResult;
  }

  async saveIdempotent(requestId: string, result: ApiResult, ttlEpochSec: number): Promise<void> {
    await this.doc.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `IDEMP#${requestId}`,
          SK: `IDEMP#${requestId}`,
          entityType: 'IDEMP',
          result,
          ttl: ttlEpochSec,
        },
      })
    );
  }

  private async bumpStateVersion(): Promise<void> {
    await this.doc.send(
      new UpdateCommand({
        TableName: this.tableName,
        Key: META_KEY,
        UpdateExpression: 'SET stateVersion = stateVersion + :one',
        ExpressionAttributeValues: { ':one': 1 },
      })
    );
  }

  private async scanAllItems(): Promise<Array<Record<string, unknown>>> {
    const out: Array<Record<string, unknown>> = [];
    let lastKey: Record<string, unknown> | undefined;
    do {
      const res = await this.doc.send(
        new ScanCommand({ TableName: this.tableName, ExclusiveStartKey: lastKey })
      );
      if (res.Items) out.push(...(res.Items as Array<Record<string, unknown>>));
      lastKey = res.LastEvaluatedKey as Record<string, unknown> | undefined;
    } while (lastKey);
    return out;
  }

  private async batchWriteChunks(requests: Array<Record<string, unknown>>): Promise<void> {
    for (let i = 0; i < requests.length; i += 25) {
      const chunk = requests.slice(i, i + 25);
      await this.doc.send(
        new BatchWriteCommand({
          RequestItems: {
            [this.tableName]: chunk as NonNullable<
              ConstructorParameters<typeof BatchWriteCommand>[0]['RequestItems']
            >[string],
          },
        })
      );
    }
  }
}
