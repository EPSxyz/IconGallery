import { shareImage, size } from "@/lib/shareImage";

export { size };
export const alt = "Fan Funds: the charities your favorite athletes champion";
export const contentType = "image/png";

export default function Image() {
  return shareImage({ eyebrow: "Where fans give back", title: "Fan Funds", lines: ["The charities your favorite athletes champion"], signed: false });
}
