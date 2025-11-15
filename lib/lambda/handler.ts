import { DynamoDBClient, PutItemCommand } from "@aws-sdk/client-dynamodb";
import { v4 as uuid } from "uuid";

const client = new DynamoDBClient({});
const tableName = process.env.TABLE_NAME!;

export const main = async (event: any) => {
  const id = uuid();
  const item = {
    id: { S: id },
    timestamp: { S: new Date().toISOString() }
  };

  await client.send(new PutItemCommand({
    TableName: tableName,
    Item: item
  }));

  return {
    statusCode: 200,
    body: JSON.stringify({ message: "Saved", id })
  };
};
