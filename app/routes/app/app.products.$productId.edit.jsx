import React, { useState, useEffect, useRef } from 'react';
import { json } from "@remix-run/node";
import { useLoaderData, useFetcher } from "@remix-run/react";
import { Page, Card, Layout, FormLayout, RangeSlider, Button, Text, TextField } from "@shopify/polaris";
import { ProductViewer } from "../../components/ProductViewer";
import { useAppBridge } from "@shopify/app-bridge-react";
import * as AppBridgeActions from '@shopify/app-bridge/actions';
const { Admin } = AppBridgeActions;

// Loader fetches the initial product data when the page loads.
// In a real app, you'd fetch from your DB using params.productId
export async function loader({ params }) {
  console.log("Fetching data for product to edit:", params.productId);
  return json({
    id: params.productId,
    width: 2,
    height: 1.5,
    depth: 0.01,
    textureUrl: '/textures/product_texture.jpg',
    normalUrl: '/textures/product_normal.jpg',
  });
}

// Action handles form submissions to save data.
export async function action({ request }) {
  const formData = await request.formData();
  const productData = Object.fromEntries(formData);
  
  // In a real app, you would save this data to your database.
  console.log("Saving product data:", productData);

  // Return a success message.
  return json({ success: true });
}

export default function AdminProductEdit() {
  const initialData = useLoaderData();
  const fetcher = useFetcher();
  const app = useAppBridge();
  const viewerRef = useRef();
  
  // Component state manages form inputs for a live preview in the ProductViewer.
  const [product, setProduct] = useState(initialData);

  // When the form is submitted and the action returns, show a notification.
  useEffect(() => {
    if (fetcher.state === 'idle' && fetcher.data?.success) {
      shopify.toast.show('Product saved!');
    }
  }, [fetcher]);

  const handleProductChange = (value, name) => {
    setProduct(prev => ({ ...prev, [name]: value }));
  };

  const handleOpenPicker = async (target) => {
    try {
      const result = await app.dispatch(Admin.Action.SELECT_FILES);
      const fileUrl = result.files[0]?.url;
      if (!fileUrl) return;
      setProduct(prev => ({ ...prev, [target]: fileUrl }));
    } catch (error) {
      // This error is thrown when the user cancels the picker
      console.log("File picker was cancelled.", error);
    }
  };

  const handleExport = () => {
    if (viewerRef.current) {
      viewerRef.current.exportGLB();
    }
  };

  return (
    <Page>
      <Layout>
        <Layout.Section>
          <Text variant="headingLg" as="h2">Product Preview</Text>
          <div style={{ height: '60vh', marginTop: '20px', border: '1px solid #ccc', borderRadius: '8px' }}>
            {/* The ref allows us to call the exportGLB method on the viewer */}
            <ProductViewer ref={viewerRef} {...product} />
          </div>
        </Layout.Section>
        <Layout.Section variant="oneThird">
          <Card>
            <fetcher.Form method="post">
              <FormLayout>
                <input type="hidden" name="id" value={product.id} />
                <RangeSlider
                  label={`Width: ${product.width}m`}
                  name="width"
                  value={product.width}
                  onChange={(val) => handleProductChange(val, 'width')}
                  min={1} max={5} step={0.1} output
                />
                <RangeSlider
                  label={`Height: ${product.height}m`}
                  name="height"
                  value={product.height}
                  onChange={(val) => handleProductChange(val, 'height')}
                  min={1} max={5} step={0.1} output
                />
                <RangeSlider
                  label={`Depth: ${product.depth}m`}
                  name="depth"
                  value={product.depth}
                  onChange={(val) => handleProductChange(val, 'depth')}
                  min={1} max={5} step={0.1} output
                />
                <FormLayout.Group condensed>
                  <TextField
                    label="Texture Map URL"
                    name="textureUrl"
                    value={product.textureUrl}
                    onChange={(val) => handleProductChange(val, 'textureUrl')}
                    autoComplete="off"
                  />
                  <Button onClick={() => handleOpenPicker('textureUrl')}>Select File</Button>
                </FormLayout.Group>
                <FormLayout.Group condensed>
                  <TextField
                    label="Normal Map URL"
                    name="normalUrl"
                    value={product.normalUrl}
                    onChange={(val) => handleProductChange(val, 'normalUrl')}
                    autoComplete="off"
                  />
                  <Button onClick={() => handleOpenPicker('normalUrl')}>Select File</Button>
                </FormLayout.Group>
                <Button submit fullWidth variant="primary" loading={fetcher.state === 'submitting'}>
                  Save Changes
                </Button>
                <Button onClick={handleExport} fullWidth>
                  Download .glb
                </Button>
              </FormLayout>
            </fetcher.Form>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
