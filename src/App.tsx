import React, { useState } from "react";
import PDFViewer from "./components/PDFViewer";

const App: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      setFile(e.target.files[0]);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      {/* Heading */}
      <h1 className="text-3xl font-bold text-center mb-6">React PDF Viewer</h1>

      {/* Main Layout */}
      <div className="flex space-x-6">
        {/* Left Panel: File Input */}
        <div className="w-1/4 flex flex-col space-y-4">
          <label className="font-semibold">Choose PDF File</label>
          <input
            type="file"
            accept="application/pdf"
            onChange={handleFileChange}
            className="border border-gray-300 p-2 rounded"
          />
        </div>

        {/* Right Panel: PDF Viewer */}
        <div className="w-3/4">
          {file ? (
            <PDFViewer file={file} />
          ) : (
            <div className="flex items-center justify-center h-full border border-dashed border-gray-400 rounded bg-white p-10">
              No PDF selected
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default App;
