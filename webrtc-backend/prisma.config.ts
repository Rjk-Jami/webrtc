import { defineConfig } from "prisma/config";
import dotenv from "dotenv";

dotenv.config();

export default defineConfig({
    schema: "prisma/schema.prisma",

    // REQUIRED for prisma migrate / db push
    datasource: {
        url: process.env.DATABASE_URL!,
    },
});
