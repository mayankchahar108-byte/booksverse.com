// BOOKVERSE APP

const themeBtn = document.getElementById("themeBtn");

if (themeBtn) {
    themeBtn.addEventListener("click", () => {
        document.body.classList.toggle("light");
        themeBtn.textContent =
            document.body.classList.contains("light")
            ? "Dark mode"
            : "Light mode";
    });
}

// Load Supabase library
const script = document.createElement("script");
script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";

script.onload = async () => {
    try {
        const config = window.BOOKVERSE_CONFIG;

        if (!config || !config.supabaseUrl || !config.supabaseAnonKey) {
            throw new Error("Supabase configuration missing");
        }

        window.bookverseDB = window.supabase.createClient(
            config.supabaseUrl,
            config.supabaseAnonKey
        );

        console.log("BOOKVERSE Supabase connected!");

        const { data, error } = await window.bookverseDB
            .from("books")
            .select("id")
            .limit(1);

        if (error) {
            console.error("Database error:", error.message);
        } else {
            console.log("Database connection successful!");
        }

    } catch (error) {
        console.error("Connection error:", error.message);
    }
};

script.onerror = () => {
    console.error("Supabase library could not load.");
};

document.head.appendChild(script);

// Search
document.getElementById("searchBtn")?.addEventListener("click", () => {
    const q = document.getElementById("searchInput").value.trim();

    alert(q ? "Search feature will be connected next." : "Please enter a book name.");
});
