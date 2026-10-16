import { handle, ok } from "@/lib/api";
import { getAuthUser } from "@/lib/session";

export const GET = handle(async () => ok({ user: await getAuthUser() }));
