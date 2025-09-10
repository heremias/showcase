import {
  json,
  unstable_composeUploadHandlers,
  unstable_createFileUploadHandler,
  unstable_parseMultipartFormData,
  unstable_createMemoryUploadHandler,
} from "@remix-run/node";
import { useLoaderData, useFetcher } from "@remix-run/react";
import { Page, Layout, Card, List, Button, Text, BlockStack, InlineStack, Box } from "@shopify/polaris";
import fs from "fs/promises";
import path from "path";

// The directory we want to manage.
// Using process.cwd() makes it robust to where you run the app from.
const PUBLIC_TEXTURES_PATH = path.join(process.cwd(), "public", "textures");

// This loader runs on the server and reads the file system.
export async function loader() {
  try {
    // Ensure the directory exists to avoid errors
    await fs.mkdir(PUBLIC_TEXTURES_PATH, { recursive: true });
    const files = await fs.readdir(PUBLIC_TEXTURES_PATH);
    return json({ files, error: null });
  } catch (error) {
    console.error("Error listing files:", error);
    return json({ files: [], error: "Could not read the textures directory." }, { status: 500 });
  }
}

// This action handles form submissions, like deleting a file.
export async function action({ request }) {
  const contentType = request.headers.get("Content-Type") || "";

  // Handle file uploads from multipart forms
  if (contentType.includes("multipart/form-data")) {
    const uploadHandler = unstable_composeUploadHandlers(
      unstable_createFileUploadHandler({
        directory: PUBLIC_TEXTURES_PATH,
        // Sanitize filename to prevent security risks like path traversal
        file: ({ filename }) => filename.replace(/[^a-zA-Z0-9_.-]/g, ""),
      }),
      // parse everything else into memory
      unstable_createMemoryUploadHandler(),
    );

    try {
      const formData = await unstable_parseMultipartFormData(request, uploadHandler);
      return json({ success: true, action: "upload" });
    } catch (error) {
      console.error("File upload error:", error);
      return json({ success: false, error: "File upload failed." }, { status: 500 });
    }
  }

  // Handle standard form posts for file deletion
  const formData = await request.formData();
  const { _action, filename } = Object.fromEntries(formData);


  if (_action === "delete") {
    // **SECURITY WARNING**: This check prevents path traversal attacks.
    // It ensures we only operate on a plain filename within our target directory.
    if (!filename || path.basename(filename) !== filename) {
      return json({ success: false, error: "Invalid filename." }, { status: 400 });
    }

    try {
      await fs.unlink(path.join(PUBLIC_TEXTURES_PATH, filename));
      return json({ success: true });
    } catch (error) {
      console.error("Error deleting file:", error);
      return json({ success: false, error: `Could not delete ${filename}.` }, { status: 500 });
    }
  }

  return json({ success: false, error: "Invalid action." }, { status: 400 });
}

export default function FilesPage() {
  const { files, error } = useLoaderData();
  const fetcher = useFetcher();

  return (
    <Page title="File Management">
      <Layout>
        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <Text variant="headingMd" as="h2">
                Upload New Texture
              </Text>
              <Text as="p">
                Upload a .jpg or .png file to the <code>/public/textures</code> directory.
              </Text>
              <fetcher.Form method="post" encType="multipart/form-data">
                <input
                  type="file"
                  name="fileUpload"
                  accept="image/jpeg, image/png"
                />
                <Box paddingBlockStart="200">
                  <Button submit loading={fetcher.state !== "idle"}>Upload File</Button>
                </Box>
              </fetcher.Form>
            </BlockStack>
          </Card>
        </Layout.Section>
        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <Text variant="headingMd" as="h2">
                Files in <code>/public/textures</code>
              </Text>
              {error && <p style={{ color: 'red' }}>{error}</p>}
              {files.length > 0 ? (
                <List type="bullet">
                  {files.map((file) => (
                    <List.Item key={file}>
                      <InlineStack blockAlign="center" align="space-between">
                        <Text as="span">{file}</Text>
                        <fetcher.Form method="post">
                          <input type="hidden" name="_action" value="delete" />
                          <input type="hidden" name="filename" value={file} />
                          <Button
                            submit
                            variant="primary"
                            tone="critical"
                            size="slim"
                            loading={fetcher.state !== "idle" && fetcher.formData?.get('filename') === file}
                          >
                            Delete
                          </Button>
                        </fetcher.Form>
                      </InlineStack>
                    </List.Item>
                  ))}
                </List>
              ) : (
                <Text as="p">No files found in the textures directory.</Text>
              )}
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}