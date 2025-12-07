import { Amplify } from 'aws-amplify';

// AWS Cognito設定
// 注意: 環境変数から設定を読み込みます。本番環境では必ず環境変数を設定してください。
const awsConfig = {
  Auth: {
    region: process.env.NEXT_PUBLIC_AWS_REGION || process.env.AWS_REGION || 'ap-northeast-1',
    userPoolId: process.env.NEXT_PUBLIC_AWS_COGNITO_USER_POOL_ID || '',
    userPoolWebClientId: process.env.NEXT_PUBLIC_AWS_COGNITO_CLIENT_ID || '',
    authenticationFlowType: 'USER_SRP_AUTH',
    oauth: {
      domain: process.env.NEXT_PUBLIC_AWS_COGNITO_DOMAIN || 'your-cognito-domain.auth.ap-northeast-1.amazoncognito.com',
      scope: ['email', 'openid', 'profile'],
      redirectSignIn: process.env.NEXT_PUBLIC_COGNITO_REDIRECT_SIGN_IN || 'http://localhost:3000/dashboard',
      redirectSignOut: process.env.NEXT_PUBLIC_COGNITO_REDIRECT_SIGN_OUT || 'http://localhost:3000/login',
      responseType: 'code',
    },
  },
  API: {
    endpoints: [
      {
        name: 'customerSupportApi',
        endpoint: process.env.NEXT_PUBLIC_API_ENDPOINT || 'https://your-api-gateway-url.amazonaws.com',
        region: process.env.NEXT_PUBLIC_AWS_REGION || process.env.AWS_REGION || 'ap-northeast-1',
      },
    ],
  },
};

// 必須設定のチェック
if (!awsConfig.Auth.userPoolId || !awsConfig.Auth.userPoolWebClientId) {
  console.warn(
    'Warning: AWS Cognito configuration is missing. ' +
    'Please set NEXT_PUBLIC_AWS_COGNITO_USER_POOL_ID and NEXT_PUBLIC_AWS_COGNITO_CLIENT_ID environment variables.'
  );
}

// Amplify設定を初期化
Amplify.configure(awsConfig);

export default awsConfig;