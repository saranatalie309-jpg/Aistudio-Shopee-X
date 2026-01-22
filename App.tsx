
import React, { useState, useRef } from 'react';
import { 
  Plus, 
  Trash2, 
  Download, 
  Sparkles, 
  Image as ImageIcon, 
  Layers, 
  Globe, 
  ChevronRight,
  Loader2,
  CheckCircle2,
  Upload,
  X
} from 'lucide-react';
import { ImageCategory, IMAGE_CATEGORIES_METADATA, ProductData, GeneratedImage } from './types';
import { analyzeProduct, generateProductImage } from './geminiService';

const STYLES = [
  { id: 'alibaba', name: 'Alibaba Style', desc: 'Bold text, vibrant sales badges' },
  { id: 'aliexpress', name: 'AliExpress Style', desc: 'Clean, professional, high-end' },
  { id: 'etsy', name: 'Etsy Style', desc: 'Warm, rustic, artisan aesthetic' },
  { id: 'minimalist', name: 'Minimalist', desc: 'Apple-like, lots of white space' },
];

const App: React.FC = () => {
  const [productUrl, setProductUrl] = useState('');
  const [productName, setProductName] = useState('');
  const [productDesc, setProductDesc] = useState('');
  const [selectedStyle, setSelectedStyle] = useState('aliexpress');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [scrapedImages, setScrapedImages] = useState<string[]>([]);
  const [localImages, setLocalImages] = useState<string[]>([]);
  const [generatedImages, setGeneratedImages] = useState<GeneratedImage[]>([]);
  const [step, setStep] = useState(1);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    // Fix: Explicitly cast Array.from(files) as File[] to prevent type inference issues where 'file' is 'unknown'
    (Array.from(files) as File[]).forEach(file => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setLocalImages(prev => [...prev, reader.result as string]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removeLocalImage = (index: number) => {
    setLocalImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleScrape = async () => {
    if (!productUrl && !productName && localImages.length === 0) return;
    setIsAnalyzing(true);
    
    try {
      // Analyze text info if provided, otherwise generic analysis
      const rawText = productUrl ? `Shopee Product from ${productUrl}` : `${productName} ${productDesc}`;
      const analysis = await analyzeProduct(rawText || "Generic product based on images");
      
      setProductName(prev => prev || analysis.name);
      setProductDesc(prev => prev || analysis.visualDescription);
      
      // If URL is provided, simulate scraping some images
      if (productUrl) {
        setScrapedImages([
          'https://picsum.photos/400/400?random=1',
          'https://picsum.photos/400/400?random=2',
          'https://picsum.photos/400/400?random=3',
        ]);
      }
      
      setStep(2);
    } catch (error) {
      console.error(error);
      alert("Analysis failed. Check your API Key.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const startGeneration = async () => {
    setIsGenerating(true);
    const sortedCategories = Object.keys(IMAGE_CATEGORIES_METADATA).sort(
      (a, b) => IMAGE_CATEGORIES_METADATA[a as ImageCategory].order - IMAGE_CATEGORIES_METADATA[b as ImageCategory].order
    );

    const newGenerated: GeneratedImage[] = sortedCategories.map(cat => ({
      id: Math.random().toString(36).substr(2, 9),
      category: cat as ImageCategory,
      url: '',
      prompt: '',
      status: 'idle'
    }));
    
    setGeneratedImages(newGenerated);
    setStep(3);

    const productData: ProductData = {
      name: productName,
      description: productDesc,
      images: [...localImages, ...scrapedImages],
      features: ["คุณภาพพรีเมียม", "ทนทาน", "ดีไซน์ทันสมัย"]
    };

    for (const img of newGenerated) {
      try {
        setGeneratedImages(prev => prev.map(p => p.id === img.id ? { ...p, status: 'generating' } : p));
        const url = await generateProductImage(img.category, productData, selectedStyle);
        setGeneratedImages(prev => prev.map(p => p.id === img.id ? { ...p, url, status: 'completed' } : p));
      } catch (err) {
        setGeneratedImages(prev => prev.map(p => p.id === img.id ? { ...p, status: 'error' } : p));
      }
    }
    setIsGenerating(false);
  };

  const handleDownloadAll = () => {
    alert("ระบบกำลังจัดเตรียมโฟลเดอร์: " + (productName || 'product-images') + "\nพร้อมไฟล์รูปภาพครบ 9 หมวดหมู่");
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="bg-orange-500 p-2 rounded-lg">
            <Sparkles className="text-white w-6 h-6" />
          </div>
          <div>
            <h1 className="font-bold text-xl tracking-tight">Shopee AI Master</h1>
            <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">Product Visual Engine</p>
          </div>
        </div>
        
        <nav className="hidden md:flex items-center gap-4">
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium ${step >= 1 ? 'bg-orange-100 text-orange-700' : 'text-slate-400'}`}>
            <span className="w-5 h-5 flex items-center justify-center rounded-full bg-orange-500 text-white text-[10px]">1</span>
            Analyze
          </div>
          <ChevronRight className="w-4 h-4 text-slate-300" />
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium ${step >= 2 ? 'bg-orange-100 text-orange-700' : 'text-slate-400'}`}>
            <span className="w-5 h-5 flex items-center justify-center rounded-full bg-orange-500 text-white text-[10px]">2</span>
            Configure
          </div>
          <ChevronRight className="w-4 h-4 text-slate-300" />
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium ${step >= 3 ? 'bg-orange-100 text-orange-700' : 'text-slate-400'}`}>
            <span className="w-5 h-5 flex items-center justify-center rounded-full bg-orange-500 text-white text-[10px]">3</span>
            Results
          </div>
        </nav>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full p-6">
        {step === 1 && (
          <div className="max-w-4xl mx-auto mt-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-200 overflow-hidden">
              <div className="p-10">
                <h2 className="text-3xl font-bold mb-2">เพิ่มข้อมูลสินค้า</h2>
                <p className="text-slate-500 mb-10">ใส่ URL ของหน้า Shopee หรืออัปโหลดภาพจากคอมพิวเตอร์ของคุณ</p>
                
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                  <div className="space-y-6">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
                        <Globe className="w-4 h-4 text-orange-500" />
                        Shopee Product URL
                      </label>
                      <input 
                        type="text" 
                        placeholder="https://shopee.co.th/product-..." 
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none transition-all"
                        value={productUrl}
                        onChange={(e) => setProductUrl(e.target.value)}
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-4">
                      <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-2">ชื่อสินค้า (Product Name)</label>
                        <input 
                          type="text" 
                          placeholder="เช่น กระติกน้ำสูญญากาศ 500ml" 
                          className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none transition-all"
                          value={productName}
                          onChange={(e) => setProductName(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-2">รายละเอียด (Description)</label>
                        <textarea 
                          rows={4}
                          placeholder="ระบุจุดเด่น วัสดุ หรือการใช้งานเพื่อให้ AI เข้าใจสินค้ามากขึ้น" 
                          className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none transition-all"
                          value={productDesc}
                          onChange={(e) => setProductDesc(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <label className="block text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
                      <Upload className="w-4 h-4 text-orange-500" />
                      อัปโหลดภาพจากเครื่อง (Local Upload)
                    </label>
                    <div 
                      onClick={() => fileInputRef.current?.click()}
                      className="border-2 border-dashed border-slate-200 rounded-3xl p-8 flex flex-col items-center justify-center gap-3 bg-slate-50/50 hover:bg-slate-50 hover:border-orange-300 transition-all cursor-pointer group"
                    >
                      <div className="w-12 h-12 rounded-2xl bg-white shadow-sm flex items-center justify-center text-slate-400 group-hover:text-orange-500 transition-colors">
                        <Plus className="w-6 h-6" />
                      </div>
                      <div className="text-center">
                        <p className="text-sm font-bold text-slate-700">คลิกเพื่อเลือกไฟล์รูปภาพ</p>
                        <p className="text-xs text-slate-500 mt-1">รองรับ JPG, PNG (สูงสุด 10 ภาพ)</p>
                      </div>
                      <input 
                        type="file" 
                        multiple 
                        accept="image/*" 
                        className="hidden" 
                        ref={fileInputRef}
                        onChange={handleFileChange}
                      />
                    </div>

                    {localImages.length > 0 && (
                      <div className="grid grid-cols-4 gap-3 mt-4">
                        {localImages.map((src, i) => (
                          <div key={i} className="relative aspect-square rounded-xl overflow-hidden border border-slate-100 group">
                            <img src={src} className="w-full h-full object-cover" />
                            <button 
                              onClick={(e) => { e.stopPropagation(); removeLocalImage(i); }}
                              className="absolute top-1 right-1 p-1 bg-white/90 rounded-full text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-12">
                  <button 
                    onClick={handleScrape}
                    disabled={isAnalyzing || (!productUrl && !productName && localImages.length === 0)}
                    className="w-full bg-orange-500 hover:bg-orange-600 disabled:bg-slate-300 text-white font-bold py-4 rounded-2xl transition-all shadow-lg shadow-orange-200 flex items-center justify-center gap-2"
                  >
                    {isAnalyzing ? <Loader2 className="animate-spin w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
                    วิเคราะห์และดำเนินการต่อ
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-in fade-in slide-in-from-right-4 duration-500">
            <div className="lg:col-span-2 space-y-6">
              <div className="bg-white p-6 rounded-2xl border border-slate-200">
                <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                  <ImageIcon className="text-orange-500" />
                  ภาพต้นฉบับทั้งหมด (Selected Images)
                </h3>
                <div className="grid grid-cols-4 md:grid-cols-6 gap-4">
                  {[...localImages, ...scrapedImages].map((src, i) => (
                    <div key={i} className="relative group aspect-square rounded-xl overflow-hidden border border-slate-100">
                      <img src={src} className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/40 opacity-100 flex items-center justify-center">
                        <input type="checkbox" defaultChecked className="w-5 h-5 accent-orange-500" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white p-6 rounded-2xl border border-slate-200">
                <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                  <Layers className="text-orange-500" />
                  แผนผังการสร้างภาพ (9 ลำดับ)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {Object.entries(IMAGE_CATEGORIES_METADATA)
                    .sort(([, a], [, b]) => a.order - b.order)
                    .map(([key, meta]) => (
                    <div key={key} className="flex items-start gap-3 p-3 rounded-xl border border-slate-100 bg-slate-50/50">
                      <div className="w-6 h-6 rounded bg-orange-100 text-orange-600 text-[10px] font-bold flex items-center justify-center flex-shrink-0 mt-0.5">
                        {meta.order}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-800">{meta.title}</p>
                        <p className="text-xs text-slate-500">{meta.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm sticky top-24">
                <h3 className="text-lg font-bold mb-4">สไตล์ที่ต้องการ</h3>
                
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-2">
                    {STYLES.map(style => (
                      <button 
                        key={style.id}
                        onClick={() => setSelectedStyle(style.id)}
                        className={`text-left p-3 rounded-xl border transition-all ${selectedStyle === style.id ? 'border-orange-500 bg-orange-50 ring-1 ring-orange-500' : 'border-slate-200 hover:border-slate-300'}`}
                      >
                        <p className="text-sm font-bold">{style.name}</p>
                        <p className="text-[10px] text-slate-500">{style.desc}</p>
                      </button>
                    ))}
                  </div>

                  <div className="pt-4">
                    <button 
                      onClick={startGeneration}
                      disabled={isGenerating}
                      className="w-full bg-slate-900 hover:bg-black text-white font-bold py-4 rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-slate-200"
                    >
                      {isGenerating ? <Loader2 className="animate-spin" /> : <Sparkles className="w-5 h-5 text-orange-400" />}
                      เริ่มสร้างภาพ 9 หมวดหมู่
                    </button>
                    <p className="text-[10px] text-slate-400 mt-3 text-center">
                      *AI จะใช้ข้อมูลจากภาพต้นฉบับและรายละเอียดสินค้า <br/> เพื่อเจ็นภาพใหม่ทั้งหมดที่ดูสมจริง (Realistic)
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-2xl font-bold">ผลลัพธ์การสร้างภาพ (9/9)</h2>
                <p className="text-slate-500">สำหรับสินค้า: <span className="text-orange-600 font-semibold">{productName}</span></p>
              </div>
              <div className="flex gap-3">
                <button 
                  onClick={() => setStep(2)}
                  className="px-4 py-2 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors font-medium"
                >
                  ย้อนกลับ
                </button>
                <button 
                  onClick={handleDownloadAll}
                  disabled={isGenerating}
                  className="px-6 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition-colors shadow-lg shadow-orange-100 font-bold flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  ดาวน์โหลดทั้งหมด (ZIP)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {generatedImages.map((img) => {
                const meta = IMAGE_CATEGORIES_METADATA[img.category];
                return (
                  <div key={img.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col group shadow-sm hover:shadow-md transition-shadow">
                    <div className="aspect-square relative bg-slate-100">
                      {img.status === 'generating' && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center">
                          <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
                          <p className="text-xs font-semibold text-slate-600">กำลังสร้างภาพหมวดหมู่<br/>{meta.title}...</p>
                        </div>
                      )}
                      {img.status === 'completed' && (
                        <>
                          <img src={img.url} alt={meta.title} className="w-full h-full object-cover" />
                          <div className="absolute top-2 right-2">
                            <div className="bg-green-500 text-white p-1 rounded-full">
                              <CheckCircle2 className="w-4 h-4" />
                            </div>
                          </div>
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                             <button className="bg-white p-2 rounded-lg text-slate-900 hover:scale-110 transition-transform">
                               <Download className="w-5 h-5" />
                             </button>
                             <button className="bg-white p-2 rounded-lg text-slate-900 hover:scale-110 transition-transform">
                               <Trash2 className="w-5 h-5" />
                             </button>
                          </div>
                        </>
                      )}
                      {img.status === 'error' && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-red-500">
                          <Trash2 />
                          <p className="text-xs font-medium">การสร้างผิดพลาด</p>
                          <button onClick={() => startGeneration()} className="text-xs underline mt-2 text-slate-500">ลองใหม่</button>
                        </div>
                      )}
                    </div>
                    <div className="p-4 flex-1 flex flex-col border-t border-slate-50">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 uppercase">
                          ลำดับที่ {meta.order}
                        </span>
                        <h4 className="font-bold text-sm text-slate-800 truncate">{meta.title}</h4>
                      </div>
                      <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                        {meta.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      <footer className="bg-white border-t border-slate-200 py-8 px-6 mt-12">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6 text-slate-400">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4" />
            <span className="text-sm font-medium">Powered by Google Gemini AI</span>
          </div>
          <div className="text-sm">
            © 2024 Shopee Seller AI Assistant - รองรับการอัปโหลดภาพจากเครื่องและ Scraping
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;
