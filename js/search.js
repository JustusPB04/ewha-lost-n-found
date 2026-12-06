
const BUCKET = "item-images";

const searchInput = document.getElementById("searchInput");
const locationFilter = document.getElementById("locationFilter");
const categoryFilter = document.getElementById("categoryFilter");
const dateFilter = document.getElementById("dateFilter");
const sortSelect = document.getElementById("sortSelect");

const itemList = document.getElementById("itemList");
const resultCount = document.getElementById("resultCount");
const noResults = document.getElementById("noResults");

// Load categories from Supabase
async function loadCategories() {
    const { data, error } = await supabaseClient
        .from("categories")
        .select("id, name")
        .order("name", { ascending: true });

    if (error) {
        console.error("Failed to load categories:", error);
        return;
    }

    data.forEach((category) => {
        const option = document.createElement("option");
        option.value = category.id;
        option.textContent = category.name;
        categoryFilter.appendChild(option);
    });
}

// Get the first image of an item
async function getFirstItemImageUrl(itemId) {
    const { data: images, error } = await supabaseClient
        .from("item_images")
        .select("storage_path")
        .eq("item_id", itemId)
        .order("created_at", { ascending: true })
        .limit(1);

    if (error || !images || images.length === 0) {
        return null;
    }

    const { data: signedData, error: signedError } =
        await supabaseClient.storage
            .from(BUCKET)
            .createSignedUrl(images[0].storage_path, 3600);

    if (signedError) {
        console.error("Failed to create image URL:", signedError);
        return null;
    }

    return signedData.signedUrl;
}

// Load items from Supabase
async function loadItems() {
    const { data: items, error } = await supabaseClient
        .from("items")
        .select(`
            id,
            user_id,
            category_id,
            name,
            description,
            pickup_method,
            found_date,
            found_location,
            created_at,
            categories ( name )
        `)
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Failed to load items:", error);
        noResults.textContent = "Failed to load items.";
        noResults.style.display = "block";
        return;
    }

    itemList.innerHTML = "";

    if (!items || items.length === 0) {
        resultCount.textContent = "0";
        noResults.textContent = "No items found.";
        noResults.style.display = "block";
        return;
    }

    for (const item of items) {
        const card = document.createElement("div");
        card.className = "item-card";
        card.style.cursor = "pointer";

        // Store information for search and filters
        card.dataset.name = item.name || "";
        card.dataset.category = item.category_id || "";
        card.dataset.location = item.found_location || "";
        card.dataset.date = item.found_date || item.created_at || "";

        // Open item details
        card.addEventListener("click", () => {
            window.location.href =
                `item.html?id=${encodeURIComponent(item.id)}&from=search`;
        });

        // Load image
        const signedUrl = await getFirstItemImageUrl(item.id);

        const imagePlaceholder = document.createElement("div");
        imagePlaceholder.className = "image-placeholder";

        if (signedUrl) {
            const img = document.createElement("img");
            img.src = signedUrl;
            img.alt = item.name || "Item image";
            imagePlaceholder.appendChild(img);
        } else {
            imagePlaceholder.textContent = "📦";
        }

        // Item information
        const info = document.createElement("div");
        info.className = "item-info";

        const title = document.createElement("h3");
        title.textContent = item.name || "Unnamed Item";

        const location = document.createElement("p");
        location.className = "item-meta";
        location.textContent =
            `Location: ${item.found_location || "Unknown"}`;

        const effectiveDate = item.found_date || item.created_at;

        const formattedDate = effectiveDate
            ? new Date(effectiveDate).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric"
            })
            : "Unknown";

        const date = document.createElement("p");
        date.className = "item-meta";
        date.textContent = `Date: ${formattedDate}`;

        const category = document.createElement("p");
        category.className = "item-meta";
        category.textContent =
            `Category: ${item.categories?.name || "Uncategorized"}`;

        info.appendChild(title);
        info.appendChild(location);
        info.appendChild(date);
        info.appendChild(category);

        const arrow = document.createElement("span");
        arrow.className = "arrow";
        arrow.textContent = "›";

        card.appendChild(imagePlaceholder);
        card.appendChild(info);
        card.appendChild(arrow);

        itemList.appendChild(card);
    }

    filterItems();
}

// Search and filter items
function filterItems() {
    const keyword = searchInput.value.toLowerCase().trim();
    const location = locationFilter.value;
    const category = categoryFilter.value;
    const dateOption = dateFilter.value;

    const today = new Date();

    const cards = Array.from(
        itemList.querySelectorAll(".item-card")
    );

    let visibleCount = 0;

    cards.forEach((card) => {
        const name = card.dataset.name.toLowerCase();
        const cardLocation = card.dataset.location;
        const cardCategory = card.dataset.category;
        const cardDate = new Date(card.dataset.date);

        let matchesDate = true;

        if (dateOption === "today") {
            matchesDate =
                cardDate.toDateString() === today.toDateString();

        } else if (dateOption === "week") {
            const difference =
                (today - cardDate) / (1000 * 60 * 60 * 24);

            matchesDate =
                difference >= 0 && difference <= 7;

        } else if (dateOption === "month") {
            matchesDate =
                cardDate.getMonth() === today.getMonth() &&
                cardDate.getFullYear() === today.getFullYear();
        }

        const matchesKeyword = name.includes(keyword);
        const matchesLocation =
            !location || cardLocation === location;
        const matchesCategory =
            !category || cardCategory === category;

        const visible =
            matchesKeyword &&
            matchesLocation &&
            matchesCategory &&
            matchesDate;

        card.style.display = visible ? "flex" : "none";

        if (visible) visibleCount++;
    });

    resultCount.textContent = visibleCount;
    noResults.style.display =
        visibleCount === 0 ? "block" : "none";
}

// Sort items
function sortItems() {
    const cards = Array.from(
        itemList.querySelectorAll(".item-card")
    );

    const sortType = sortSelect.value;

    cards.sort((a, b) => {
        if (sortType === "newest") {
            return new Date(b.dataset.date) - new Date(a.dataset.date);
        }

        if (sortType === "oldest") {
            return new Date(a.dataset.date) - new Date(b.dataset.date);
        }

        if (sortType === "name") {
            return a.dataset.name.localeCompare(b.dataset.name);
        }

        return 0;
    });

    cards.forEach((card) => itemList.appendChild(card));

    filterItems();
}

// Event listeners
searchInput.addEventListener("input", filterItems);
locationFilter.addEventListener("change", filterItems);
categoryFilter.addEventListener("change", filterItems);
dateFilter.addEventListener("change", filterItems);
sortSelect.addEventListener("change", sortItems);

// Initialize page
async function initializePage() {
    try {
        const user = await requireAuthentication();

        if (!user) return;

        await loadCategories();
        await loadItems();

    } catch (error) {
        console.error("Failed to initialize search page:", error);
        noResults.textContent = "Failed to load search page.";
        noResults.style.display = "block";
    }
}

initializePage();
