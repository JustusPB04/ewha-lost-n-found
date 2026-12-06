
// item.js - Load and display item details (pages/item.html)

const message = document.getElementById("message");
const itemContainer = document.getElementById("itemContainer");
const imageContainer = document.getElementById("imageContainer");

const itemName = document.getElementById("itemName");
const itemCategory = document.getElementById("itemCategory");
const itemDescription = document.getElementById("itemDescription");
const foundDate = document.getElementById("foundDate");
const foundLocation = document.getElementById("foundLocation");
const pickupMethod = document.getElementById("pickupMethod");
const foundButton = document.getElementById("foundButton");

function showMessage(text, isError = false) {
    message.textContent = text;
    message.className = isError ? "text-danger" : "text-muted";
    message.style.display = "block";
    itemContainer.style.display = "none";
}

function formatDate(dateString) {
    if (!dateString) return "Unknown";

    return new Date(dateString).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric"
    });
}

async function loadItemDetail() {
    try {
        // 1. Check login
        const { data: sessionData, error: sessionError } =
            await supabaseClient.auth.getSession();

        if (sessionError) throw sessionError;

        if (!sessionData.session) {
            showMessage("Please log in to view item details.", true);
            return;
        }

        // 2. Get item ID from URL
        const params = new URLSearchParams(window.location.search);
        const itemId = params.get("id");

        if (!itemId) {
            showMessage("Invalid item ID.", true);
            return;
        }

        // 3. Load item from database
        const { data: item, error: itemError } = await supabaseClient
            .from("items")
            .select(`
                id,
                user_id,
                name,
                description,
                pickup_method,
                found_date,
                found_location,
                created_at,
                categories ( name )
            `)
            .eq("id", itemId)
            .single();

        if (itemError) throw itemError;

        // 4. Display item information
        itemName.textContent = item.name || "Unnamed Item";
        itemCategory.textContent = item.categories?.name || "Uncategorized";
        itemDescription.textContent =
            item.description || "No description provided.";
        foundDate.textContent = formatDate(item.found_date);
        foundLocation.textContent = item.found_location || "Unknown";
        pickupMethod.textContent =
            item.pickup_method || "Not specified";

        // 5. Load images from item_images
        imageContainer.innerHTML = "";

        const { data: images, error: imagesError } = await supabaseClient
            .from("item_images")
            .select("storage_path")
            .eq("item_id", itemId)
            .order("created_at", { ascending: true });

        if (imagesError) throw imagesError;

        if (images && images.length > 0) {
            for (const image of images) {
                if (!image.storage_path) continue;

                // Private bucket: create a temporary signed URL
                const { data: urlData, error: urlError } =
                    await supabaseClient.storage
                        .from("item-images")
                        .createSignedUrl(image.storage_path, 3600);

                if (urlError) {
                    console.error("Could not load image:", urlError);
                    continue;
                }

                const img = document.createElement("img");
                img.src = urlData.signedUrl;
                img.alt = item.name || "Item image";
                img.className = "item-image";

                imageContainer.appendChild(img);
            }
        }

        if (imageContainer.children.length === 0) {
            imageContainer.textContent = "No images available.";
        }

        // 6. Mark item as returned (delete item)
        foundButton.addEventListener("click", async () => {
            const confirmed = confirm(
                "Are you sure you want to mark this item as returned?"
            );

            if (!confirmed) return;

            foundButton.disabled = true;

            const { error: deleteError } = await supabaseClient
                .from("items")
                .delete()
                .eq("id", item.id);

            if (deleteError) {
                alert("Failed to mark item as returned: " + deleteError.message);
                foundButton.disabled = false;
                return;
            }

            alert("Item successfully marked as returned.");

            const params = new URLSearchParams(window.location.search);
            const source = params.get("from");

            if (source === "profile") {
                window.location.href = "profile.html";
            } else {
                window.location.href = "search.html";
            }
        });

        // 7. Show item details
        message.style.display = "none";
        itemContainer.style.display = "block";

    } catch (error) {
        console.error("Failed to load item:", error);
        showMessage("Failed to load item details: " + error.message, true);
    }
}

// Start loading the item
loadItemDetail();
