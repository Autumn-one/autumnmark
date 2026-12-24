#### Image Uploader Configuration

##### PicGo

PicGo is a CLI tool that uploads images to various cloud providers. See the [PicGo documentation](https://picgo.github.io/PicGo-Doc/en/guide/) for installation, configuration, and supported backends.

Once PicGo is installed and configured, choose **PicGo-Core** in *Preferences → Images & Video* and select **Upload to cloud** as the image insert action (or upload existing images from the image conversion dialog).

##### PicList

[PicList](https://github.com/Kuingsmile/PicList) is a cloud storage and image management app based on PicGo with a built-in HTTP upload server.

1. Install and launch PicList (or run `picgo-server` from PicList-Core) and configure your image host.
2. Keep PicList's built-in server enabled (default endpoint: `http://127.0.0.1:36677/upload`).
3. Choose **PicList** in *Preferences → Images & Video*. Optionally specify an **Image Bed (`picbed`)**, **Config Name (`configName`)**, or a remote server URL and **Server Key (`key`)**.

##### CLI Script

You can also choose **CLI Script** to run a custom executable script that receives the local image file path as its argument and prints the uploaded URL to standard output.
