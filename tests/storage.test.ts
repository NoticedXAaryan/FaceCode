import { expect, it } from 'vitest';
import { presign } from '@/lib/storage';

it('signs addresses the way AWS documents', () => {
  // The worked example from "Authenticating Requests: Using Query Parameters (AWS Signature Version 4)".
  const url = presign(
    { endpoint: 'https://examplebucket.s3.amazonaws.com', bucket: '', region: 'us-east-1', accessKey: 'AKIAIOSFODNN7EXAMPLE', secretKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY' },
    'GET', 'test.txt', 86400, new Date('2013-05-24T00:00:00Z'),
  );
  expect(url).toBe('https://examplebucket.s3.amazonaws.com/test.txt?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=AKIAIOSFODNN7EXAMPLE%2F20130524%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20130524T000000Z&X-Amz-Expires=86400&X-Amz-SignedHeaders=host&X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404');
});
