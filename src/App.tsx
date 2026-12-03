import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ApiKeyBar } from "./components/ApiKeyBar";
import { CreateDocumentPage } from "./pages/CreateDocumentPage";
import { EditorPage } from "./pages/EditorPage";
import { HomePage } from "./pages/HomePage";
import { TemplatesPage } from "./pages/TemplatesPage";

export function App() {
  return (
    <BrowserRouter>
      <ApiKeyBar />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/templates" element={<TemplatesPage />} />
        <Route path="/documents/new" element={<CreateDocumentPage />} />
        <Route path="/documents/:documentId" element={<EditorPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
