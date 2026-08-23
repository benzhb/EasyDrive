import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const requiredEnvironmentVariable = (name: string): string => {
    const value = process.env[name];

    if (!value) throw new Error(`${name} is required`);
    return value;
};

const supabaseUrl = requiredEnvironmentVariable("SUPABASE_URL");
const supabaseSecretKey = requiredEnvironmentVariable("SUPABASE_SECRET_KEY");
const supabaseStorageBucket = requiredEnvironmentVariable(
    "SUPABASE_STORAGE_BUCKET",
);

export const supabase = createClient(supabaseUrl, supabaseSecretKey, {
    auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
    },
});

export const assertPrivateStorageBucket = async (): Promise<void> => {
    const { data, error } = await supabase.storage.getBucket(
        supabaseStorageBucket,
    );

    if (error) {
        throw new Error(`Unable to verify Supabase Storage bucket: ${error.message}`);
    }
    if (data.public) {
        throw new Error("SUPABASE_STORAGE_BUCKET must be private");
    }
};

export { supabaseStorageBucket };
