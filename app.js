
// ======================================
// BOOKVERSE - DIGITAL LIBRARY
// ======================================

const CONFIG = window.BOOKVERSE_CONFIG;

if (!CONFIG || !CONFIG.supabaseUrl || !CONFIG.supabaseAnonKey) {
    alert("Supabase configuration missing. Please check config.js");
} else {

    // Load Supabase Library
    const loadSupabase = () => new Promise((resolve, reject) => {
        if (window.supabase) {
            resolve();
            return;
        }

        const script = document.createElement("script");
        script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
        script.onload = resolve;
        script.onerror = reject;
        document.head.appendChild(script);
    });

    async function startBookverse() {
        try {
            await loadSupabase();

            const db = window.supabase.createClient(
                CONFIG.supabaseUrl,
                CONFIG.supabaseAnonKey
            );

            window.bookverseDB = db;

            console.log("BOOKVERSE connected!");

            // Theme button
            const themeBtn = document.getElementById("themeBtn");

            if (themeBtn) {
                themeBtn.addEventListener("click", () => {
                    document.body.classList.toggle("light");

                    themeBtn.textContent =
                        document.body.classList.contains("light")
                        ? "Dark Mode"
                        : "Light Mode";
                });
            }

            // Create Library Section
            const library = document.createElement("section");
            library.id = "bookverse-library";

            library.innerHTML = `
                <style>
                    #bookverse-library {
                        padding: 35px 18px;
                        max-width: 1200px;
                        margin: auto;
                        color: inherit;
                    }

                    #bookverse-library h2 {
                        font-size: 28px;
                        margin-bottom: 8px;
                    }

                    #bookverse-library .library-subtitle {
                        opacity: .7;
                        margin-bottom: 22px;
                    }

                    #bookverse-library .library-search {
                        display: flex;
                        gap: 10px;
                        margin-bottom: 25px;
                    }

                    #bookverse-library input {
                        flex: 1;
                        min-width: 0;
                        padding: 13px;
                        border-radius: 10px;
                        border: 1px solid #8886;
                        background: transparent;
                        color: inherit;
                    }

                    #bookverse-library .book-grid {
                        display: grid;
                        grid-template-columns:
                            repeat(auto-fit, minmax(210px, 1fr));
                        gap: 18px;
                    }

                    #bookverse-library .book-card {
                        border: 1px solid #8884;
                        border-radius: 15px;
                        padding: 17px;
                        background: #8881;
                        overflow: hidden;
                    }

                    #bookverse-library .book-cover {
                        width: 100%;
                        height: 190px;
                        object-fit: cover;
                        border-radius: 10px;
                        background: #8882;
                    }

                    #bookverse-library .book-card h3 {
                        margin: 13px 0 7px;
                        font-size: 18px;
                    }

                    #bookverse-library .book-card p {
                        opacity: .75;
                        font-size: 14px;
                    }

                    #bookverse-library .read-book {
                        width: 100%;
                        border: 0;
                        padding: 12px;
                        margin-top: 12px;
                        border-radius: 9px;
                        background: #c59b45;
                        color: #111;
                        font-weight: bold;
                        cursor: pointer;
                    }

                    #bookverse-library .library-message {
                        padding: 20px;
                        text-align: center;
                        opacity: .75;
                    }
                </style>

                <h2>Explore Our Library</h2>
                <p class="library-subtitle">
                    Discover and read your favourite books.
                </p>

                <div class="library-search">
                    <input
                        id="bookSearch"
                        type="search"
                        placeholder="Search books, authors or categories..."
                    >
                </div>

                <div id="bookGrid" class="book-grid">
                    <p class="library-message">Loading books...</p>
                </div>
            `;

            const footer = document.querySelector("footer");

            if (footer) {
                document.body.insertBefore(library, footer);
            } else {
                document.body.appendChild(library);
            }

            const grid = document.getElementById("bookGrid");
            const searchInput = document.getElementById("bookSearch");

            let allBooks = [];

            // Load approved books
            async function loadBooks() {
                grid.innerHTML =
                    '<p class="library-message">Loading books...</p>';

                const { data, error } = await db
                    .from("books")
                    .select(`
                        id,
                        title,
                        author_name,
                        description,
                        language,
                        category,
                        cover_path,
                        pdf_path
                    `)
                    .eq("status", "approved")
                    .order("created_at", { ascending: false });

                if (error) {
                    console.error("Books error:", error.message);
                    grid.innerHTML =
                        '<p class="library-message">Books load nahi ho paayi. Please try again.</p>';
                    return;
                }

                allBooks = data || [];
                showBooks(allBooks);
            }

            // Display books
            async function showBooks(books) {
                grid.innerHTML = "";

                if (!books.length) {
                    grid.innerHTML =
                        '<p class="library-message">No approved books found.</p>';
                    return;
                }

                for (const book of books) {
                    const card = document.createElement("article");
                    card.className = "book-card";

                    const cover = document.createElement("img");
                    cover.className = "book-cover";
                    cover.alt = "Book cover";
                    cover.src = "";

                    if (book.cover_path) {
                        const { data: coverData } = await db
                            .storage
                            .from("book-covers")
                            .createSignedUrl(book.cover_path, 3600);

                        if (coverData?.signedUrl) {
                            cover.src = coverData.signedUrl;
                        }
                    }

                    const title = document.createElement("h3");
                    title.textContent = book.title || "Untitled Book";

                    const author = document.createElement("p");
                    author.textContent =
                        "Author: " + (book.author_name || "Unknown");

                    const category = document.createElement("p");
                    category.textContent =
                        "Category: " + (book.category || "General");

                    const language = document.createElement("p");
                    language.textContent =
                        "Language: " + (book.language || "Not specified");

                    const button = document.createElement("button");
                    button.className = "read-book";
                    button.textContent = "Read Book";

                    button.addEventListener("click", async () => {
                        if (!book.pdf_path) {
                            alert("PDF file path is missing.");
                            return;
                        }

                        button.disabled = true;
                        button.textContent = "Opening...";

                        try {
                            const { data, error } = await db
                                .storage
                                .from("book-pdfs")
                                .createSignedUrl(book.pdf_path, 3600);

                            if (error || !data?.signedUrl) {
                                throw error || new Error("PDF URL not available");
                            }

                            window.open(
                                data.signedUrl,
                                "_blank",
                                "noopener"
                            );

                        } catch (err) {
                            console.error("PDF error:", err);
                            alert("PDF open nahi hui. Storage policy aur PDF path check karein.");
                        } finally {
                            button.disabled = false;
                            button.textContent = "Read Book";
                        }
                    });

                    card.append(
                        cover,
                        title,
                        author,
                        category,
                        language,
                        button
                    );

                    grid.appendChild(card);
                }
            }

            // Search books
            searchInput.addEventListener("input", () => {
                const query = searchInput.value
                    .trim()
                    .toLowerCase();

                const filtered = allBooks.filter(book => {
                    return [
                        book.title,
                        book.author_name,
                        book.category,
                        book.language
                    ].some(value =>
                        (value || "").toLowerCase().includes(query)
                    );
                });

                showBooks(filtered);
            });

            // Connect existing search button if present
            const oldSearchBtn = document.getElementById("searchBtn");
            const oldSearchInput = document.getElementById("searchInput");

            if (oldSearchBtn && oldSearchInput) {
                oldSearchBtn.addEventListener("click", () => {
                    searchInput.value = oldSearchInput.value;
                    searchInput.dispatchEvent(new Event("input"));
                    library.scrollIntoView({ behavior: "smooth" });
                });
            }

            await loadBooks();

        } catch (error) {
            console.error("BOOKVERSE startup error:", error);
            alert("BOOKVERSE connection error. Please check config.js and internet.");
        }
    }

    startBookverse();
}
