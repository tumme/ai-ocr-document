import { NextRequest, NextResponse } from "next/server";

const OCR_BACKEND_URL = process.env.OCR_BACKEND_URL || "http://localhost:8000";

export async function POST(req: NextRequest) {
  console.log("POST /api/process - Proxying to Python backend");

  try {
    const formData = await req.formData();

    // Forward the request to the Python backend
    const response = await fetch(`${OCR_BACKEND_URL}/process`, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ detail: "Unknown error" }));
      console.error("Python backend error:", errorData);
      return NextResponse.json(
        { error: errorData.detail || "Failed to process invoice" },
        { status: response.status }
      );
    }

    const data = await response.json();
    console.log("Successfully received response from Python backend");
    return NextResponse.json(data);

  } catch (error: any) {
    console.error("Error proxying to Python backend:", error);

    // Check if the Python backend is not running
    if (error.cause?.code === "ECONNREFUSED") {
      return NextResponse.json(
        { error: "OCR backend is not running. Please start it with: cd ocr-backend && python main.py" },
        { status: 503 }
      );
    }

    return NextResponse.json(
      { error: error.message || "Failed to process invoice" },
      { status: 500 }
    );
  }
}
