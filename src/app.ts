import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { corsOptions } from './config/cors';
import { env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import { notFoundHandler } from './middleware/notFound';
import { apiRateLimiter } from './middleware/rateLimit';
import { requestId } from './middleware/requestId';
import apiRouter from './routes';

export function createApp() {
  const app = express();

  if (env.NODE_ENV === 'production' || Boolean(process.env.VERCEL)) {
    app.set('trust proxy', 1);
  }

  app.use(requestId);
  app.use(helmet());
  app.use(cors(corsOptions));
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(apiRateLimiter);

  app.use('/api/v1', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
