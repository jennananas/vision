export type WishStatus = "pending" | "purchased" | "abandoned";

export interface WishList {
  id: string;
  name: string;
}

export interface Wish {
  id: string;
  title: string;
  description: string;
  category: string;
  priceCents: number;
  link: string;
  image: string;
  addedOn: string;
  createdAt: string;
  status: WishStatus;
  listId?: string | null;
}

export type WishInput = Pick<Wish, "title" | "description" | "category" | "priceCents" | "link" | "image"> & { listId: string | null };

export interface Wishlist {
  categories: string[];
  items: Wish[];
  lists?: WishList[];
}
