import { redirect } from "next/navigation";

export default function StockAdjustmentRedirect() {
  redirect("/sale-invoice?kind=stock_in");
}
