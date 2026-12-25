import { createClient } from "@supabase/supabase-js";

const url = process.env.REACT_APP_SUPABASE_URL;
const key = process.env.REACT_APP_SUPABASE_PUBLISHABLE_KEY;
// بدون إعداد Supabase يشتغل البرنامج ويحفظ على الجهاز فقط
export const supabase = url && key && !url.includes("YOUR-PROJECT") ? createClient(url, key) : null;
