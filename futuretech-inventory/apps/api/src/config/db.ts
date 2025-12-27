import mongoose from "mongoose";
import { ENV } from "./env";

export async function connectDb() {
  mongoose.set("strictQuery", true);
  await mongoose.connect(ENV.MONGODB_URI);
  // eslint-disable-next-line no-console
  console.log("[db] connected");
}
