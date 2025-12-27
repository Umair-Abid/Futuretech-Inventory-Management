import { redirect } from "next/navigation";

export default function StockTransferRedirect() {
  redirect("/sale-invoice?kind=stock_transfer");
}
