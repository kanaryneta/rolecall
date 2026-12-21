import { describe, expect, it } from "vitest";
import { cleanFileName, contentDisposition, cvNameFromFile, fileSize, isViewable, fileKind } from "@/lib/files";

describe("files", () => {
  it("opens PDFs and images in the browser, and downloads anything that could run as a page", () => {
    expect(isViewable("application/pdf")).toBe(true);
    expect(isViewable("image/png")).toBe(true);
    expect(isViewable("text/html")).toBe(false);
    expect(isViewable("image/svg+xml")).toBe(false);
    expect(isViewable("application/vnd.openxmlformats-officedocument.wordprocessingml.document")).toBe(false);
  });

  it("keeps only the file's own name", () => {
    expect(cleanFileName("C:\\Users\\neta\\קו״ח נטע.pdf")).toBe("קו״ח נטע.pdf");
    expect(cleanFileName("../../etc/passwd")).toBe("passwd");
    expect(cleanFileName('a"b\n.pdf')).toBe("ab.pdf");
    expect(cleanFileName("   ")).toBe("קובץ");
  });

  it("sends a Hebrew name safely in the header", () => {
    const header = contentDisposition("מטלה.pdf", true);
    expect(header).toMatch(/^inline; filename="[\x20-\x7e]+"; filename\*=UTF-8''/);
    expect(header).toContain(encodeURIComponent("מטלה.pdf"));
    expect(contentDisposition("a.docx", false)).toMatch(/^attachment;/);
  });

  it("names a CV version after its file, without repeating a name", () => {
    expect(cvNameFromFile("קו״ח פיתוח.pdf", [])).toBe("קו״ח פיתוח");
    expect(cvNameFromFile("קו״ח פיתוח.docx", ["קו״ח פיתוח"])).toBe("קו״ח פיתוח (2)");
    expect(cvNameFromFile("cv.pdf", ["cv", "cv (2)"])).toBe("cv (3)");
    expect(cvNameFromFile(".pdf", [])).toBe("קורות חיים");
  });

  it("shows sizes in Hebrew units", () => {
    expect(fileSize(500)).toBe("500 בתים");
    expect(fileSize(350 * 1024)).toBe("350 ק״ב");
    expect(fileSize(1.5 * 1024 * 1024)).toBe("1.5 מ״ב");
  });
});

describe("fileKind", () => {
  it("names the kind of file from its type, or its ending", () => {
    expect(fileKind("cv.pdf", "application/pdf")).toBe("PDF");
    expect(fileKind("cv.png", "image/png")).toBe("תמונה");
    expect(fileKind("קו״ח.docx", "application/octet-stream")).toBe("Word");
    expect(fileKind("cv.pages", "")).toBe("PAGES");
    expect(fileKind("cv", "")).toBe("קובץ");
  });
});
