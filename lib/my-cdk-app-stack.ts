import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigw from 'aws-cdk-lib/aws-apigatewayv2';
import * as integrations from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as subs from 'aws-cdk-lib/aws-sns-subscriptions';
import * as eventbridge from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';

export class CdkAppStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // -------------------------
    // DynamoDB Table
    // -------------------------
    const table = new dynamodb.Table(this, 'ItemsTable', {
      partitionKey: { name: 'id', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.DESTROY
    });

    // -------------------------
    // Lambda Function
    // -------------------------
    const fn = new lambda.Function(this, 'ApiLambda', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'handler.main',
      code: lambda.Code.fromAsset('lambda'),
      environment: {
        TABLE_NAME: table.tableName
      }
    });

    table.grantReadWriteData(fn);

    // -------------------------
    // API Gateway HTTP API
    // -------------------------
    const api = new apigw.HttpApi(this, 'HttpApi', {
      apiName: 'StarterApi'
    });

    api.addRoutes({
      path: '/items',
      methods: [apigw.HttpMethod.GET, apigw.HttpMethod.POST],
      integration: new integrations.HttpLambdaIntegration('LambdaIntegration', fn)
    });

    // -------------------------
    // SQS Queue
    // -------------------------
    const queue = new sqs.Queue(this, 'MyQueue', {
      visibilityTimeout: cdk.Duration.seconds(30)
    });

    // -------------------------
    // SNS Topic + SQS Subscription
    // -------------------------
    const topic = new sns.Topic(this, 'MyTopic');
    topic.addSubscription(new subs.SqsSubscription(queue));

    // -------------------------
    // EventBridge Rule routing to Lambda
    // -------------------------
    const rule = new eventbridge.Rule(this, 'AppEventRule', {
      eventPattern: {
        source: ['app.events'],
        detailType: ['request.saved']
      }
    });

    rule.addTarget(new targets.LambdaFunction(fn));

    new cdk.CfnOutput(this, 'HttpApiUrl', { value: api.apiEndpoint });
    new cdk.CfnOutput(this, 'QueueUrl', { value: queue.queueUrl });
    new cdk.CfnOutput(this, 'SnsTopicArn', { value: topic.topicArn });
  }
}
