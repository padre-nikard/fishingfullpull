(function () {
    const candidates = ["/img/logo.png", "/img/logo.jpg", "/img/logo.jpeg", "/img/logo.webp", "img/logo.png"];
    
    function resolveLogo(imgs, idx) {
        if (!imgs.length) return;
        const testImg = new Image();
        testImg.onload = function () {
            const foundSrc = candidates[idx];
            imgs.forEach((img) => {
                if (img.getAttribute("src") !== foundSrc) {
                    img.src = foundSrc;
                }
            });
            const icon = document.querySelector('link[rel="icon"]');
            if (icon) icon.href = foundSrc;
        };
        testImg.onerror = function () {
            if (idx + 1 < candidates.length) {
                resolveLogo(imgs, idx + 1);
            }
        };
        testImg.src = candidates[idx];
    }

    document.addEventListener("DOMContentLoaded", function () {
        const logoImgs = Array.from(document.querySelectorAll("img.js-logo"));
        resolveLogo(logoImgs, 0);
    });
})();
