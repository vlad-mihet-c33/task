import express from 'express';
import cors from 'cors';
import router from './routes';
import { errorMiddleware } from './middlewares/error.middleware';

const app = express();

app.use(cors({ origin: 'http://localhost:3000' }));
app.use(express.json());

// All API routes
app.use('/api', router);

// Error middleware must be registered last
app.use(errorMiddleware);

export default app;
