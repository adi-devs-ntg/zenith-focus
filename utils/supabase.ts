
// Supabase disabled for local mode
export const supabase = {
    auth: {
        getUser: async () => ({ data: { user: null } }),
        signInWithOAuth: async () => ({ error: new Error("Supabase is disabled") })
    },
    from: () => ({
        select: () => ({ eq: () => ({ single: () => ({ data: null }), order: () => ({ limit: () => ({ data: null }) }), data: null }) }),
        upsert: async () => ({})
    })
};
