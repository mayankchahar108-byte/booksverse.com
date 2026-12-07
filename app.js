
/* =========================================
   BOOKVERSE - DIGITAL LIBRARY
   Database + Search + Online PDF Reader
========================================= */

(async function () {
    const CONFIG = window.BOOKVERSE_CONFIG;

    // 1. Check configuration
    if (!CONFIG?.supabaseUrl || !CONFIG?.supabaseAnonKey) {
        showError("Supabase config.js missing or incorrect.");
        return;
    }

    // 2. Load Supabase
    try {
        if (!window.supabase) {
            await new Promise((resolve, reject) => {
                const script = document.createElement("script");
                script.src =
                    "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
                script.onload = resolve;
                script.onerror = reject;
                document.head.appendChild(script);
            });
        }

        const db = window.supabase.createClient(
            CONFIG.supabaseUrl,
            CONFIG.supabaseAnonKey
        );

        window.bookverseDB = db;

        // 3. Create Library UI
        const section = document.createElement("section");
        section.id = "bookverse-library";

        section.innerHTML = `
        <style>
            #bookverse-library {
                max-width: 1200px;
                margin: 35px auto;
                padding: 25px 18px;
                color: inherit;
            }

            #bookverse-library .bv-heading {
                font-size: 30px;
                margin-bottom: 8px;
            }

            #bookverse-library .bv-subtitle {
                opacity: .7;
                margin-bottom: 24px;
            }

            #bookverse-library .bv-search {
                width: 100%;
                padding: 14px;
                margin-bottom: 24px;
                border: 1px solid #8886;
                border-radius: 12px;
                background: transparent;
                color: inherit;
                box-sizing: border-box;
                font-size: 15px;
            }

            #bookverse-library .bv-grid {
                display: grid;
                grid-template-columns:
                    repeat(auto-fit, minmax(210px, 1fr));
                gap: 20px;
            }

            #bookverse-library .bv-card {
                padding: 16px;
                border: 1px solid #8885;
                border-radius: 16px;
                background: #8881;
                min-width: 0;
            }

            #bookverse-library .bv-cover {
                height: 190px;
                width: 100%;
                object-fit: cover;
                border-radius: 10px;
                background: #8882;
            }

            #bookverse-library .bv-card h3 {
                font-size: 18px;
                margin: 14px 0 8px;
                overflow-wrap: anywhere;
            }

            #bookverse-library .bv-card p {
                font-size: 14px;
                opacity: .75;
                overflow-wrap: anywhere;
            }

            #bookverse-library .bv-read {
                width: 100%;
                padding: 13px;
                margin-top: 12px;
                border: none;
                border-radius: 10px;
                background: #c59b45;
                color: #111;
                font-weight: bold;
                cursor: pointer;
            }

            #bookverse-library .bv-read:disabled {
                opacity: .6;
                cursor: wait;
            }

            #bookverse-library .bv-message {
                padding: 20px;
                border: 1px solid #8885;
                border-radius: 12px;
                overflow-wrap: anywhere;
            }
        </style>

        <h2 class="bv-heading">Explore Our Library</h2>
        <p class="bv-subtitle">
            Discover and read books online.
        </p>

        <input
            id="bvSearch"
            class="bv-search"
            type="search"
            placeholder="Search books, authors or categories..."
        >

        <div id="bvStatus" class="bv-message">
            Connecting to BOOKVERSE...
        </div>

        <div id="bvGrid" class="bv-grid"></div>
        `;

        const footer = document.querySelector("footer");

        if (footer) {
            document.body.insertBefore(section, footer);
        } else {
            document.body.appendChild(section);
        }

        const grid = document.getElementById("bvGrid");
        const status = document.getElementById("bvStatus");
        const search = document.getElementById("bvSearch");

        let books = [];

        function showError(message) {
            const old = document.getElementById("bv-error");
            if (old) old.remove();

            const box = document.createElement("div");
            box.id = "bv-error";
            box.style.cssText =
                "margin:20px;padding:18px;border:1px solid #d66;border-radius:12px;color:#e66;overflow-wrap:anywhere;";

            box.textContent = message;
            document.body.appendChild(box);
        }

        // 4. Display books
        function displayBooks(list) {
            grid.innerHTML = "";

            if (!list.length) {
                grid.innerHTML =
                    '<p class="bv-message">No approved books found.</p>';
                return;
            }

            list.forEach(book => {
                const card = document.createElement("article");
                card.className = "bv-card";

                const cover = document.createElement("img");
                cover.className = "bv-cover";
                cover.alt = "Book cover";
                cover.src =
                    "https://placehold.co/400x550/20202a/ffffff?text=BOOK";

                if (book.cover_path) {
                    db.storage
                        .from("book-covers")
                        .createSignedUrl(book.cover_path, 3600)
                        .then(({ data, error }) => {
                            if (!error && data?.signedUrl) {
                                cover.src = data.signedUrl;
                            }
                        });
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
                button.className = "bv-read";
                button.textContent = "Read Book";

                button.addEventListener("click", async () => {
                    if (!book.pdf_path) {
                        alert("This book has no PDF path.");
                        return;
                    }

                    // Open a blank tab immediately to avoid popup blocking
                    const newTab = window.open("about:blank", "_blank");

                    button.disabled = true;
                    button.textContent = "Opening PDF...";

                    try {
                        const { data, error } = await db
                            .storage
                            .from("book-pdfs")
                            .createSignedUrl(book.pdf_path, 3600);

                        if (error) throw error;

                        if (!data?.signedUrl) {
                            throw new Error("Signed PDF URL not available");
                        }

                        if (newTab) {
                            newTab.location.href = data.signedUrl;
                        } else {
                            window.location.href = data.signedUrl;
                        }

                    } catch (error) {
                        if (newTab) newTab.close();

                        alert(
                            "PDF Error: " +
                            (error.message || "Could not open PDF")
                        );

                        console.error("PDF error:", error);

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
            });
        }

        // 5. Load approved books
        async function loadBooks() {
            status.textContent = "Loading approved books...";
            grid.innerHTML = "";

            const { data, error } = await db
                .from("books")
                .select("*")
                .eq("status", "approved")
                .order("created_at", { ascending: false });

            if (error) {
                console.error("BOOKVERSE DATABASE ERROR:", error);

                status.textContent =
                    "DATABASE ERROR: " +
                    error.message +
                    (error.code ? " | Code: " + error.code : "") +
                    (error.hint ? " | Hint: " + error.hint : "");

                return;
            }

            books = data || [];

            status.textContent =
                "Database connected. Approved books found: " +
                books.length;

            displayBooks(books);
        }

        // 6. Search
        search.addEventListener("input", () => {
            const query = search.value.toLowerCase().trim();

            const filtered = books.filter(book => {
                const text = [
                    book.title,
                    book.author_name,
                    book.category,
                    book.language
                ].join(" ").toLowerCase();

                return text.includes(query);
            });

            displayBooks(filtered);
        });

        // 7. Theme button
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

        // 8. Existing search button
        const oldSearchBtn = document.getElementById("searchBtn");
        const oldSearchInput = document.getElementById("searchInput");

        if (oldSearchBtn && oldSearchInput) {
            oldSearchBtn.addEventListener("click", () => {
                search.value = oldSearchInput.value;
                search.dispatchEvent(new Event("input"));

                section.scrollIntoView({ behavior: "smooth" });
            });
        }

        // Start
        await loadBooks();

    } catch (error) {
        console.error("BOOKVERSE STARTUP ERROR:", error);
        showError("STARTUP ERROR: " + error.message);
    }
})();
