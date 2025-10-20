import { useState, useCallback } from 'react'
import { Upload, FileText, Download, HelpCircle, CheckCircle, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Progress } from '@/components/ui/progress'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

interface ConversionResult {
  success: boolean
  file_id: string
  message: string
}

function App() {
  const [file, setFile] = useState<File | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isConverting, setIsConverting] = useState(false)
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<ConversionResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    
    const droppedFile = e.dataTransfer.files[0]
    if (droppedFile) {
      handleFileSelect(droppedFile)
    }
  }, [])

  const handleFileSelect = (selectedFile: File) => {
    const validExtensions = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'tiff', 'pdf']
    const fileExtension = selectedFile.name.split('.').pop()?.toLowerCase()
    
    if (fileExtension && validExtensions.includes(fileExtension)) {
      setFile(selectedFile)
      setError(null)
      setResult(null)
    } else {
      setError('Please select a valid image (JPG, PNG, GIF, BMP, TIFF) or PDF file.')
      setFile(null)
    }
  }

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      handleFileSelect(selectedFile)
    }
  }

  const handleConvert = async () => {
    if (!file) return

    setIsConverting(true)
    setProgress(0)
    setError(null)
    setResult(null)

    const progressInterval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 90) {
          clearInterval(progressInterval)
          return 90
        }
        return prev + 10
      })
    }, 200)

    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch(`${API_URL}/api/convert`, {
        method: 'POST',
        body: formData,
      })

      clearInterval(progressInterval)
      setProgress(100)

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.detail || 'Conversion failed')
      }

      const data: ConversionResult = await response.json()
      setResult(data)
    } catch (err) {
      clearInterval(progressInterval)
      setError(err instanceof Error ? err.message : 'An error occurred during conversion')
    } finally {
      setIsConverting(false)
    }
  }

  const handleDownload = () => {
    if (result?.file_id) {
      window.location.href = `${API_URL}/api/download/${result.file_id}`
    }
  }

  const handleReset = () => {
    setFile(null)
    setResult(null)
    setError(null)
    setProgress(0)
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <header className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">Document Converter</h1>
          <p className="text-gray-600">Convert images and PDFs to editable Word documents</p>
        </header>

        <Card className="mb-8">
          <CardHeader>
            <CardTitle>Upload Your File</CardTitle>
            <CardDescription>
              Drag and drop or click to select an image or PDF file
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-lg p-12 text-center transition-colors ${
                isDragging
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-300 hover:border-gray-400'
              }`}
            >
              <input
                type="file"
                id="file-input"
                className="hidden"
                accept=".jpg,.jpeg,.png,.gif,.bmp,.tiff,.pdf"
                onChange={handleFileInputChange}
                aria-label="Upload file"
              />
              <label htmlFor="file-input" className="cursor-pointer">
                <Upload className="mx-auto h-12 w-12 text-gray-400 mb-4" aria-hidden="true" />
                <p className="text-lg font-medium text-gray-700 mb-2">
                  {file ? file.name : 'Drop your file here or click to browse'}
                </p>
                <p className="text-sm text-gray-500">
                  Supported formats: JPG, PNG, GIF, BMP, TIFF, PDF
                </p>
              </label>
            </div>

            {file && !result && (
              <div className="mt-6 flex items-center justify-between p-4 bg-gray-100 rounded-lg">
                <div className="flex items-center gap-3">
                  <FileText className="h-8 w-8 text-blue-600" aria-hidden="true" />
                  <div>
                    <p className="font-medium text-gray-900">{file.name}</p>
                    <p className="text-sm text-gray-500">
                      {(file.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={handleConvert}
                    disabled={isConverting}
                    className="bg-blue-600 hover:bg-blue-700"
                  >
                    {isConverting ? 'Converting...' : 'Convert to DOCX'}
                  </Button>
                  <Button
                    onClick={handleReset}
                    variant="outline"
                    disabled={isConverting}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            {isConverting && (
              <div className="mt-6">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-medium text-gray-700">Converting...</p>
                  <p className="text-sm text-gray-500">{progress}%</p>
                </div>
                <Progress value={progress} className="h-2" aria-label="Conversion progress" />
              </div>
            )}

            {error && (
              <Alert variant="destructive" className="mt-6">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Error</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {result && (
              <Alert className="mt-6 border-green-200 bg-green-50">
                <CheckCircle className="h-4 w-4 text-green-600" />
                <AlertTitle className="text-green-900">Conversion Successful!</AlertTitle>
                <AlertDescription className="text-green-800">
                  Your document has been converted to DOCX format.
                </AlertDescription>
                <div className="mt-4 flex gap-2">
                  <Button
                    onClick={handleDownload}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    <Download className="mr-2 h-4 w-4" />
                    Download DOCX
                  </Button>
                  <Button onClick={handleReset} variant="outline">
                    Convert Another File
                  </Button>
                </div>
              </Alert>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <HelpCircle className="h-5 w-5" aria-hidden="true" />
              Help & FAQ
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="item-1">
                <AccordionTrigger>What file types are supported?</AccordionTrigger>
                <AccordionContent>
                  We support the following file formats:
                  <ul className="list-disc list-inside mt-2 space-y-1">
                    <li>Images: JPG, JPEG, PNG, GIF, BMP, TIFF</li>
                    <li>Documents: PDF</li>
                  </ul>
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="item-2">
                <AccordionTrigger>How does the conversion work?</AccordionTrigger>
                <AccordionContent>
                  For images, we use Optical Character Recognition (OCR) technology to extract text and embed the image in the Word document. For PDFs, we extract existing text and use OCR for scanned pages. The result is a fully editable DOCX file.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="item-3">
                <AccordionTrigger>What if my PDF has no text?</AccordionTrigger>
                <AccordionContent>
                  If your PDF is a scanned document or image-based, our OCR technology will attempt to extract text from the images. The accuracy depends on the quality and clarity of the original document.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="item-4">
                <AccordionTrigger>Is there a file size limit?</AccordionTrigger>
                <AccordionContent>
                  For optimal performance, we recommend files under 10MB. Larger files may take longer to process but should still work.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="item-5">
                <AccordionTrigger>Is my data secure?</AccordionTrigger>
                <AccordionContent>
                  Files are processed in memory and temporarily stored only during conversion. They are automatically deleted after download. We do not permanently store your documents.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="item-6">
                <AccordionTrigger>The conversion failed. What should I do?</AccordionTrigger>
                <AccordionContent>
                  Common issues include:
                  <ul className="list-disc list-inside mt-2 space-y-1">
                    <li>Unsupported file format - ensure your file is in a supported format</li>
                    <li>Corrupted file - try re-saving or re-scanning your document</li>
                    <li>Very large file - try reducing the file size or resolution</li>
                  </ul>
                  If problems persist, try a different file to verify the service is working.
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </CardContent>
        </Card>

        <footer className="mt-12 text-center text-sm text-gray-500">
          <p>© 2025 Document Converter. All rights reserved.</p>
        </footer>
      </div>
    </div>
  )
}

export default App
