import { redirect } from "next/navigation";

export default function StockOnHandRedirect() {
  redirect("/products");
}
