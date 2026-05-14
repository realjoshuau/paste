import path from "node:path";
import dotenv from "dotenv";

const envPath = path.join(process.cwd(), ".env");

dotenv.config({ path: envPath });
