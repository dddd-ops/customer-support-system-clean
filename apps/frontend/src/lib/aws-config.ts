import { Amplify } from 'aws-amplify';

// AWS Cognito設定
const awsConfig = {
  Auth: {
    region: 'ap-northeast-1',
    userPoolId: 'ap-northeast-1_N1tJXbg2w',
    userPoolWebClientId: '6h59k4u23covrtm9bvf2ga4j3i',
    authenticationFlowType: 'USER_SRP_AUTH',
    oauth: {
      domain: 'your-cognito-domain.auth.ap-northeast-1.amazoncognito.com', // 後で設定
      scope: ['email', 'openid', 'profile'],
      redirectSignIn: 'http://localhost:3000/dashboard',
      redirectSignOut: 'http://localhost:3000/login',
      responseType: 'code',
    },
  },
  API: {
    endpoints: [
      {
        name: 'customerSupportApi',
        endpoint: 'https://your-api-gateway-url.amazonaws.com', // 後で設定
        region: 'ap-northeast-1',
      },
    ],
  },
};

// Amplify設定を初期化
Amplify.configure(awsConfig);

export default awsConfig;