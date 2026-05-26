import dotenv from 'dotenv';
import { resolve } from 'path';

// Load .env from the current directory first, then from parent IDE/ directory
// This must be imported BEFORE any module that reads process.env
dotenv.config({ path: resolve(process.cwd(), '.env') });
dotenv.config({ path: resolve(process.cwd(), '..', '.env') });
