declare module 'pdfjs-dist/legacy/build/pdf.mjs' {
  interface PdfTextItemLike {
    str?: string
  }
  interface PdfPageLike {
    getTextContent: () => Promise<{ items: Array<PdfTextItemLike | Record<string, unknown>> }>
  }
  interface PdfDocumentLike {
    numPages: number
    getPage: (pageNumber: number) => Promise<PdfPageLike>
  }
  export function getDocument(params: { data: Uint8Array }): {
    promise: Promise<PdfDocumentLike>
  }
}
