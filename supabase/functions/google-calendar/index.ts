import { createClient } from "npm:@supabase/supabase-js@2.109.0";
import { handleRequest } from "./service.mjs";

Deno.serve((request) => handleRequest(request, Deno.env.toObject(), createClient));
