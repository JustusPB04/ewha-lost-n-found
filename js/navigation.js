
document.addEventListener("click", async (event) => {
    const clickedElement = event.target.closest("a, button");

    if (!clickedElement) return;

    const isLogout = clickedElement.id === "logout-button";
    const href = clickedElement.getAttribute("href") || "";

    const isProtectedPage =
        href.includes("add.html") ||
        href.includes("search.html") ||
        href.includes("profile.html");

    if (!isLogout && !isProtectedPage) return;

    event.preventDefault();

    const { data, error } = await supabaseClient.auth.getSession();
    const isLoggedIn = !error && !!data.session;

    // Logout: simply do nothing if not logged in
    if (isLogout) {
        if (!isLoggedIn) return;

        const { error: logoutError } = await supabaseClient.auth.signOut();

        if (logoutError) {
            alert("Logout failed. Please try again.");
            return;
        }

        window.location.href = window.location.pathname.includes("/pages/")
            ? "../index.html"
            : "index.html";

        return;
    }

    // Protected pages: show alert if not logged in
    if (!isLoggedIn) {
        alert("Please log in to access this page.");
        return;
    }

    window.location.href = href;
});
