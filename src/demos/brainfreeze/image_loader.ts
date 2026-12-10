export function loadImage(url: string): Promise<HTMLImageElement> {
    console.debug(`loadImage requested for ${url}`);

    return new Promise((resolve, reject) => {
        const image = new Image();

        // AbortController allows us to remove both one-shot listeners after either event fires. It
        // does not cancel the image request!
        const abortController = new AbortController();
        const { signal } = abortController;

        // Listen for the load succesful event and resolve the promise.
        image.addEventListener(
            "load",
            () => {
                console.debug(`loadImage succeeded for ${url}`);

                abortController.abort();
                resolve(image);
            },
            { signal, once: true },
        );

        // Listen for errors and reject the promise if that happens.
        image.addEventListener(
            "error",
            () => {
                abortController.abort();
                reject(new Error(`failed to load image from url ${url}`));
            },
            { signal, once: true },
        );

        // Set the image src, which causes the browser to start loading the image.
        image.src = url;
    });
}
