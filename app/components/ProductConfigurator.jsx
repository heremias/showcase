import React, { useState, useCallback, useRef } from "react";
import {
  Card,
  Layout,
  Page,
  Spinner,
  RangeSlider,
  TextField,
  BlockStack,
  Button,
  Checkbox,
  FormLayout,
  Text,
} from "@shopify/polaris";
import { ClientOnly } from "./ClientOnly";
import { ProductViewer } from "./ProductViewer"; 
import { useAppBridge } from "@shopify/app-bridge-react";
import * as AppBridgeActions from '@shopify/app-bridge/actions';
const { Admin } = AppBridgeActions;

export function ProductConfigurator() {
  // State for cube dimensions
  const [width, setWidth] = useState(2);
  const [height, setHeight] = useState(1.5);
  const [depth, setDepth] = useState(0.01);

  // State for texture URLs passed to the viewer
  const [textureUrl, setTextureUrl] = useState("/textures/epiphany.jpg");
  const [normalUrl, setNormalUrl] = useState("/textures/epiphanynormal.jpg");

  // State for the text input fields to prevent loading on every keystroke
  const [textureInput, setTextureInput] = useState("epiphany.jpg");
  const [normalInput, setNormalInput] = useState("epiphanynormal.jpg");

  // State for optimization
  const [optimize, setOptimize] = useState(true);

  // Polaris RangeSlider needs a `useCallback` for its onChange handler
  const handleWidthChange = useCallback((value) => setWidth(value), []);
  const handleHeightChange = useCallback((value) => setHeight(value), []);
  const handleDepthChange = useCallback((value) => setDepth(value), []);

  const app = useAppBridge();

  // Prepends /textures/ to filenames unless it's a full URL
  const formatUrl = (input) => {
    if (!input) return undefined;
    if (input.startsWith('http') || input.startsWith('/')) {
      return input;
    }
    return `/textures/${input}`;
  };

  const handleOpenPicker = async (target) => {
    try {
      const result = await app.dispatch(Admin.Action.SELECT_FILES);
      const fileUrl = result.files[0]?.url;
      if (!fileUrl) return;
      if (target === "texture") {
        setTextureInput(fileUrl); // Update the text field
        setTextureUrl(fileUrl);   // Update the 3D viewer
      }
      if (target === "normal") {
        setNormalInput(fileUrl); // Update the text field
        setNormalUrl(fileUrl);   // Update the 3D viewer
      }
    } catch (error) {
      // This error is thrown when the user cancels the picker
      console.log("File picker was cancelled.", error);
    }
  };

  const viewerRef = useRef();

  const handleExport = () => {
    if (viewerRef.current) {
      viewerRef.current.exportGLB({ optimize });
    }
  };

  return (
    <Page>
      <Layout>
        <Layout.Section>
          <Card>
            <div style={{ height: "500px" }}>
              <ClientOnly
                fallback={
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      height: "100%",
                    }}
                  >
                    <Spinner />
                  </div>
                }
              >
                <ProductViewer
                  ref={viewerRef}
                  width={width}
                  height={height}
                  depth={depth}
                  textureUrl={textureUrl || undefined}
                  normalUrl={normalUrl || undefined}
                />
              </ClientOnly>
            </div>
          </Card>
        </Layout.Section>
        <Layout.Section secondary>
          <Card title="Configuration" sectioned>
            <BlockStack gap="400">
              <RangeSlider
                label={`Width: ${width.toFixed(2)}`}
                value={width}
                onChange={handleWidthChange}
                min={0.1}
                max={5}
                step={0.1}
                output
              />
              <RangeSlider
                label={`Height: ${height.toFixed(2)}`}
                value={height}
                onChange={handleHeightChange}
                min={0.1}
                max={5}
                step={0.1}
                output
              />
              <RangeSlider
                label={`Depth: ${depth.toFixed(2)}`}
                value={depth}
                onChange={handleDepthChange}
                min={0.1}
                max={5}
                step={0.1}
                output
              />
              <FormLayout>
                <FormLayout.Group condensed>
                  <TextField
                    label="Texture File"
                    helpText="Enter a filename from /public/textures or a full URL."
                    value={textureInput}
                    onChange={setTextureInput}
                    onBlur={() => setTextureUrl(formatUrl(textureInput))}
                    autoComplete="off"
                    placeholder="my-texture.jpg"
                  />
                  <Button onClick={() => handleOpenPicker("texture")}>Select File</Button>
                </FormLayout.Group>
                <FormLayout.Group condensed>
                  <TextField
                    label="Normal Map File"
                    helpText="Enter a filename from /public/textures or a full URL."
                    value={normalInput}
                    onChange={setNormalInput}
                    onBlur={() => setNormalUrl(formatUrl(normalInput))}
                    autoComplete="off"
                    placeholder="my-normal-map.jpg"
                  />
                  <Button onClick={() => handleOpenPicker("normal")}>Select File</Button>
                </FormLayout.Group>
              </FormLayout>
              <Checkbox
                label="Optimize file size (smaller textures)"
                checked={optimize}
                onChange={setOptimize}
              />
              <Button onClick={handleExport} fullWidth>
                Download .glb
              </Button>
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
