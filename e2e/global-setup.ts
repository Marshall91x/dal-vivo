import { randomBytes } from 'node:crypto';

import { setLocalPresenterCode } from './local-stack';

// A fresh presenter code per run; the workers read it from the environment.
export default function globalSetup() {
  const code = randomBytes(32).toString('base64url');
  setLocalPresenterCode(code);
  process.env.E2E_PRESENTER_CODE = code;
}
