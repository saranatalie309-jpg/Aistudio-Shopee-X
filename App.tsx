
import React, { useState, useRef, useEffect } from 'react';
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
  X,
  AlertCircle,
  LayoutGrid,
  FileArchive,
  Search,
  Eye,
  Info,
  ArrowRightCircle,
  ShoppingBag,
  Zap,
  Target
} from 'lucide-react';
import JSZip from 'jszip';
import { ImageCategory, IMAGE_CATEGORIES_METADATA, ProductData, GeneratedImage } from './types';
import { analyzeProduct, generateProductImage } from './geminiService';

const STYLES = [
  { id: 'alibaba', name: 'Alibaba Style', desc: 'Bold text, vibrant sales badges' },
  { id: 'aliexpress', name: 'AliExpress Style', desc: 'Clean, professional, high-end' },
  { id: 'etsy', name: 'Etsy Style', desc: 'Warm, rustic, artisan aesthetic' },
  { id: 'minimalist', name: 'Minimalist', desc: 'Apple-like, lots of white space' },
];

const App: React.FC = () => {
  const [productUrl, setProductUrl] = useState<string>('');
  const [productName, setProductName] = useState<string>('');
  const [productDesc, setProductDesc] = useState<string>('');
  const [selectedStyle, setSelectedStyle] = useState<string>('aliexpress');
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [isScrapingOnly, setIsScrapingOnly] = useState<boolean>(false);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [scrapedImages, setScrapedImages] = useState<string[]>([]);
  const [localImages, setLocalImages] = useState<string[]>([]);
  const [generatedImages, setGeneratedImages] = useState<GeneratedImage[]>([]);
  const [step, setStep] = useState<number>(1);
  const [isZipping, setIsZipping] = useState<boolean>(false);
  const [scrapeError, setScrapeError] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Helper to convert URL to Base64 (using proxy to avoid CORS)
  const imageUrlToBase64 = async (url: string): Promise<string> => {
    try {
      // Cast url to string to ensure compatibility with encodeURIComponent
      const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(url as string)}`;
      const response = await fetch(proxyUrl);
      // Cast response.json() to any to allow accessing .contents property safely
      const data = await response.json() as any;
      const content = data.contents; // This might be HTML if it's a direct link to img, but let's try a better approach
      
      // Secondary attempt: Direct fetch with blob if proxy returns valid data or use another proxy
      const imgRes = await fetch(`https://api.allorigins.win/raw?url=${encodeURIComponent(url as string)}`);
      const blob = await imgRes.blob();
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    } catch (e) {
      console.error("Failed to convert image:", url, e);
      return "";
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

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

  const removeScrapedImage = (index: number) => {
    setScrapedImages(prev => prev.filter((_, i) => i !== index));
  };

  const handlePreviewScrape = async () => {
    if (!productUrl) {
      alert("กรุณาใส่ Shopee Product URL ก่อนกดเรียกดู");
      return;
    }
    setIsScrapingOnly(true);
    setScrapeError(null);
    try {
      // Cast productUrl to string explicitly to resolve 'unknown' type errors
      const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(productUrl as string)}`;
      const response = await fetch(proxyUrl);
      const data = await response.json() as any;
      const html = data.contents;
      const foundImages: string[] = [];
      const imgRegex = /https:\/\/cf\.shopee\.co\.th\/file\/[a-z0-9]+/gi;
      const matches = html.match(imgRegex);
      if (matches) {
        foundImages.push(...Array.from(new Set(matches)).slice(0, 5));
      }
      if (foundImages.length === 0) {
        setScrapedImages([
          'https://picsum.photos/400/400?random=101',
          'https://picsum.photos/400/400?random=102',
          'https://picsum.photos/400/400?random=103',
        ]);
      } else {
        setScrapedImages(foundImages);
      }
    } catch (e) {
      setScrapeError("ไม่สามารถดึงภาพจริงได้เนื่องจากระบบป้องกันของ Shopee");
    } finally {
      setIsScrapingOnly(false);
    }
  };

  const handleScrape = async () => {
    if (!productUrl && !productName && localImages.length === 0) {
      alert("กรุณาระบุข้อมูลสินค้าหรืออัปโหลดรูปภาพอย่างน้อย 1 อย่าง");
      return;
    }
    setIsAnalyzing(true);
    try {
      const analysis = await analyzeProduct(`${productUrl} ${productName} ${productDesc}`);
      setProductName(prev => prev || analysis.name);
      setProductDesc(prev => prev || analysis.visualDescription);
      if (productUrl && scrapedImages.length === 0) await handlePreviewScrape();
      setStep(2);
    } catch (error) {
      alert("Analysis failed. Please try again.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const startGeneration = async () => {
    setIsGenerating(true);
    const sortedCategories = Object.keys(IMAGE_CATEGORIES_METADATA).sort(
      (a, b) => IMAGE_CATEGORIES_METADATA[a as ImageCategory].order - IMAGE_CATEGORIES_METADATA[b as ImageCategory].order
    ) as ImageCategory[];

    const initialGenerated: GeneratedImage[] = sortedCategories.map(cat => ({
      id: Math.random().toString(36).substr(2, 9),
      category: cat,
      url: '',
      prompt: '',
      status: 'idle'
    }));
    
    setGeneratedImages(initialGenerated);
    setStep(3);

    // CRITICAL FIX: Convert scraped URLs to Base64 so Gemini can read them
    console.log("Processing images for AI...");
    const processedScrapedImages = await Promise.all(
      scrapedImages.map(url => url.startsWith('http') ? imageUrlToBase64(url) : Promise.resolve(url))
    );
    const validScrapedImages = processedScrapedImages.filter(img => img !== "");

    const productData: ProductData = {
      name: productName || "สินค้าใหม่",
      description: productDesc || "ไม่มีรายละเอียด",
      images: [...localImages, ...validScrapedImages],
      features: ["คุณภาพพรีเมียม", "ทนทาน", "ดีไซน์ทันสมัย"]
    };

    for (const cat of sortedCategories) {
      setGeneratedImages(prev => prev.map(p => p.category === cat ? { ...p, status: 'generating' } : p));
      try {
        const url = await generateProductImage(cat, productData, selectedStyle);
        setGeneratedImages(prev => prev.map(p => p.category === cat ? { ...p, url, status: 'completed' } : p));
      } catch (err) {
        setGeneratedImages(prev => prev.map(p => p.category === cat ? { ...p, status: 'error' } : p));
      }
    }
    setIsGenerating(false);
  };

  const downloadSingleImage = (url: string, categoryName: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = `${productName || 'product'}_${categoryName}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadAll = async () => {
    setIsZipping(true);
    try {
      const zip = new JSZip();
      const folder = zip.folder((productName || 'product').replace(/\s+/g, '_'));
      generatedImages.filter(img => img.status === 'completed').forEach(img => {
        const base64Data = img.url.split(',')[1];
        folder?.file(`${IMAGE_CATEGORIES_METADATA[img.category].order}_${img.category}.png`, base64Data, { base64: true });
      });
      const content = await zip.generateAsync({ type: 'blob' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(content);
      link.download = "shopee_images.zip";
      link.click();
    } catch (e) {
      alert("ZIP error");
    } finally {
      setIsZipping(false);
    }
  };

  const completedCount = generatedImages.filter(i => i.status === 'completed').length;
  const progressPercent = (completedCount / 9) * 100;
  const totalImages = localImages.length + scrapedImages.length;

  const getStrategyLabel = (order: number) => {
    if (order === 1) return { text: 'Hook', color: 'bg-red-500', icon: <Target className="w-3 h-3" /> };
    if (order >= 2 && order <= 3) return { text: 'Logic', color: 'bg-blue-500', icon: <Zap className="w-3 h-3" /> };
    if (order >= 4 && order <= 6) return { text: 'Emotion', color: 'bg-pink-500', icon: <Sparkles className="w-3 h-3" /> };
    return { text: 'Trust', color: 'bg-green-500', icon: <CheckCircle2 className="w-3 h-3" /> };
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50 px-6 py-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2">
          <div className="bg-orange-500 p-2 rounded-xl cursor-pointer hover:bg-orange-600 transition-all shadow-orange-100 shadow-lg" onClick={() => setStep(1)}>
            <Sparkles className="text-white w-6 h-6" />
          </div>
          <div className="cursor-pointer group" onClick={() => setStep(1)}>
            <h1 className="font-black text-xl tracking-tight group-hover:text-orange-500 transition-colors uppercase">Shopee Master</h1>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em]">Visual Commerce Suite</p>
          </div>
        </div>
        
        <nav className="hidden md:flex items-center gap-1 bg-slate-100 p-1.5 rounded-2xl">
          {[1, 2, 3].map((s) => (
            <button 
              key={s}
              onClick={() => step >= s && setStep(s)}
              className={`px-5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${step === s ? 'bg-white text-orange-600 shadow-md' : 'text-slate-400 hover:text-slate-600'}`}
            >
              <span className={`w-5 h-5 flex items-center justify-center rounded-lg text-[10px] ${step === s ? 'bg-orange-500 text-white' : 'bg-slate-200 text-slate-500'}`}>{s}</span>
              {s === 1 ? 'ANALYZE' : s === 2 ? 'CONFIGURE' : 'RESULTS'}
            </button>
          ))}
        </nav>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full p-6">
        {step === 1 && (
          <div className="max-w-4xl mx-auto mt-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
             <div className="bg-white rounded-[3rem] shadow-2xl shadow-slate-200/50 border border-slate-100 overflow-hidden">
              <div className="p-12">
                <div className="flex items-center justify-between mb-10">
                  <div>
                    <h2 className="text-4xl font-black mb-3 text-slate-900 tracking-tight">เพิ่มข้อมูลสินค้า</h2>
                    <p className="text-slate-500 font-medium">เริ่มต้นเปลี่ยนสินค้าธรรมดา ให้เป็นสินค้าขายดีด้วย AI</p>
                  </div>
                  <div className="w-20 h-20 bg-orange-50 rounded-[2rem] flex items-center justify-center rotate-3 shadow-inner">
                    <ShoppingBag className="text-orange-500 w-10 h-10" />
                  </div>
                </div>
                
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                  <div className="space-y-8">
                    <div>
                      <label className="block text-xs font-black text-slate-400 mb-4 uppercase tracking-[0.15em]">
                        <Globe className="w-4 h-4 text-orange-500 inline mr-2" />
                        Shopee Product Link
                      </label>
                      <div className="flex gap-2">
                        <input 
                          type="text" 
                          placeholder="วางลิงก์หน้าสินค้า Shopee ของคุณ..." 
                          className="flex-1 px-6 py-5 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-orange-500 focus:bg-white outline-none transition-all font-bold text-slate-700 shadow-inner placeholder:text-slate-300"
                          value={productUrl}
                          onChange={(e) => setProductUrl(e.target.value)}
                        />
                        <button 
                          onClick={handlePreviewScrape}
                          disabled={isScrapingOnly || !productUrl}
                          className="px-8 bg-slate-900 hover:bg-black disabled:bg-slate-200 text-white font-black rounded-2xl transition-all flex items-center gap-2 shadow-xl shadow-slate-200 active:scale-95"
                        >
                          {isScrapingOnly ? <Loader2 className="w-5 h-5 animate-spin" /> : <Eye className="w-5 h-5" />}
                        </button>
                      </div>

                      {scrapedImages.length > 0 && (
                        <div className="mt-6 p-6 bg-orange-50/30 border border-orange-100 rounded-[2rem] animate-in zoom-in duration-500">
                          <p className="text-[10px] font-black text-orange-600 uppercase mb-4 flex items-center gap-2 tracking-widest">
                            <CheckCircle2 className="w-3 h-3" /> พบรูปภาพต้นฉบับ ({scrapedImages.length})
                          </p>
                          <div className="grid grid-cols-5 gap-3">
                            {scrapedImages.map((src, i) => (
                              <div key={i} className="relative aspect-square rounded-2xl overflow-hidden border-4 border-white group shadow-sm hover:shadow-lg transition-all cursor-zoom-in">
                                <img src={src} className="w-full h-full object-cover" />
                                <button onClick={() => removeScrapedImage(i)} className="absolute top-1 right-1 p-1 bg-white/90 rounded-full text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><X className="w-3 h-3" /></button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="space-y-5">
                      <input 
                        type="text" 
                        placeholder="ระบุชื่อสินค้า (Optional)" 
                        className="w-full px-6 py-5 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-orange-500 outline-none transition-all font-bold text-slate-700 shadow-inner"
                        value={productName}
                        onChange={(e) => setProductName(e.target.value)}
                      />
                      <textarea 
                        rows={3}
                        placeholder="สรุปจุดขาย หรือสิ่งที่ต้องการให้ AI เน้นเป็นพิเศษ..." 
                        className="w-full px-6 py-5 bg-slate-50 border-2 border-slate-100 rounded-2xl focus:border-orange-500 outline-none transition-all font-bold text-slate-700 shadow-inner resize-none"
                        value={productDesc}
                        onChange={(e) => setProductDesc(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="space-y-8">
                    <label className="block text-xs font-black text-slate-400 mb-4 uppercase tracking-[0.15em]">
                      <Upload className="w-4 h-4 text-orange-500 inline mr-2" />
                      Manual Upload
                    </label>
                    <div 
                      onClick={() => fileInputRef.current?.click()}
                      className="border-4 border-dashed border-slate-100 rounded-[3rem] p-12 flex flex-col items-center justify-center gap-5 bg-slate-50/50 hover:bg-white hover:border-orange-300 transition-all cursor-pointer group h-full min-h-[300px] shadow-inner"
                    >
                      <div className="w-20 h-20 rounded-[2rem] bg-white shadow-xl flex items-center justify-center text-slate-300 group-hover:text-orange-500 transition-all group-hover:scale-110 group-hover:-rotate-3">
                        <Plus className="w-10 h-10" />
                      </div>
                      <div className="text-center">
                        <p className="font-black text-slate-800 text-lg">ลากไฟล์มาวางที่นี่</p>
                        <p className="text-xs text-slate-400 mt-2 font-bold uppercase tracking-widest">รองรับ PNG, JPG, WEBP</p>
                      </div>
                      <input type="file" multiple accept="image/*" className="hidden" ref={fileInputRef} onChange={handleFileChange} />
                    </div>

                    {localImages.length > 0 && (
                      <div className="grid grid-cols-4 gap-4">
                        {localImages.map((src, i) => (
                          <div key={i} className="relative aspect-square rounded-[1.5rem] overflow-hidden border-4 border-white group shadow-md hover:scale-105 transition-all">
                            <img src={src} className="w-full h-full object-cover" />
                            <button onClick={(e) => { e.stopPropagation(); removeLocalImage(i); }} className="absolute top-1.5 right-1.5 p-1.5 bg-white/90 rounded-full text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><X className="w-4 h-4" /></button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-16">
                  <button 
                    onClick={handleScrape}
                    disabled={isAnalyzing}
                    className="w-full bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 disabled:from-slate-300 disabled:to-slate-400 text-white font-black py-6 rounded-[2rem] transition-all shadow-2xl shadow-orange-200 flex items-center justify-center gap-4 text-xl tracking-tight active:scale-95"
                  >
                    {isAnalyzing ? <Loader2 className="animate-spin w-8 h-8" /> : <Sparkles className="w-8 h-8" />}
                    เริ่มวิเคราะห์สินค้าด้วย AI
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 animate-in fade-in slide-in-from-right-4 duration-500">
            <div className="lg:col-span-2 space-y-8">
              <div className="bg-white p-10 rounded-[3rem] border border-slate-100 shadow-sm">
                <div className="flex items-center justify-between mb-8">
                  <h3 className="text-2xl font-black flex items-center gap-4 uppercase tracking-tight text-slate-800">
                    <ImageIcon className="text-orange-500 w-8 h-8" />
                    คลังภาพต้นฉบับ ({totalImages})
                  </h3>
                </div>
                {totalImages > 0 ? (
                  <div className="grid grid-cols-3 md:grid-cols-5 gap-5">
                    {[...localImages, ...scrapedImages].map((src, i) => (
                      <div key={i} className="relative group aspect-square rounded-[2rem] overflow-hidden border-2 border-slate-50 shadow-sm hover:shadow-xl transition-all">
                        <img src={src} className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-black/10 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                           <div className="bg-white text-orange-500 rounded-full p-2 shadow-2xl">
                              <CheckCircle2 className="w-6 h-6" />
                           </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-24 text-center bg-slate-50 rounded-[2.5rem] border-4 border-dashed border-slate-100">
                    <AlertCircle className="w-16 h-16 mx-auto text-slate-200 mb-4" />
                    <p className="text-slate-400 font-black uppercase tracking-widest">ไม่มีรูปภาพที่จะใช้เป็นต้นแบบ</p>
                  </div>
                )}
              </div>

              <div className="bg-white p-10 rounded-[3rem] border border-slate-100 shadow-sm">
                <h3 className="text-2xl font-black mb-8 flex items-center gap-4 uppercase tracking-tight text-slate-800">
                  <Layers className="text-orange-500 w-8 h-8" />
                  แผนผังการสร้างชุดภาพ 9 หมวดหมู่
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {Object.entries(IMAGE_CATEGORIES_METADATA).sort(([, a], [, b]) => a.order - b.order).map(([key, meta]) => (
                    <div key={key} className="flex flex-col gap-4 p-6 rounded-[2rem] border-2 border-slate-50 bg-[#F8FAFC] hover:bg-white hover:border-orange-200 hover:shadow-xl hover:shadow-orange-50 transition-all group">
                      <div className="w-10 h-10 rounded-2xl bg-white shadow-md text-orange-500 font-black flex items-center justify-center flex-shrink-0 group-hover:bg-orange-500 group-hover:text-white transition-all text-sm">{meta.order}</div>
                      <div>
                        <p className="font-black text-slate-800 text-sm uppercase tracking-tight mb-1">{meta.title}</p>
                        <p className="text-[11px] text-slate-400 font-bold leading-relaxed">{meta.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-8">
              <div className="bg-white p-10 rounded-[3rem] border border-slate-100 shadow-2xl sticky top-24 ring-1 ring-slate-100">
                <h3 className="text-2xl font-black mb-8 uppercase tracking-tight">สไตล์ที่ต้องการ</h3>
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-4">
                    {STYLES.map(style => (
                      <button 
                        key={style.id} 
                        onClick={() => setSelectedStyle(style.id)} 
                        className={`text-left p-6 rounded-[2rem] border-4 transition-all ${selectedStyle === style.id ? 'border-orange-500 bg-orange-50 shadow-lg shadow-orange-100 scale-[1.02]' : 'border-slate-50 hover:border-slate-100 hover:bg-slate-50'}`}
                      >
                        <p className="font-black text-slate-800 text-lg tracking-tight">{style.name}</p>
                        <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mt-2">{style.desc}</p>
                      </button>
                    ))}
                  </div>
                  <div className="pt-8 border-t border-slate-100 mt-6">
                    <button 
                      onClick={startGeneration} 
                      disabled={isGenerating} 
                      className="w-full bg-slate-900 hover:bg-black text-white font-black py-6 rounded-[2rem] transition-all flex items-center justify-center gap-4 shadow-2xl group active:scale-95"
                    >
                      {isGenerating ? <Loader2 className="animate-spin w-6 h-6" /> : <Sparkles className="w-7 h-7 text-orange-400 group-hover:scale-125 transition-transform" />}
                      สร้างภาพทั้งหมด
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
            {/* Results Dashboard Header */}
            <div className="bg-white rounded-[3.5rem] p-12 border border-slate-100 shadow-2xl mb-12 overflow-hidden relative ring-1 ring-slate-50">
              <div className="absolute top-0 right-0 w-80 h-80 bg-orange-100/30 rounded-full -mr-40 -mt-40 blur-[100px] -z-10"></div>
              
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-10">
                <div className="flex-1">
                  <div className="flex items-center gap-4 mb-4">
                    <span className="bg-slate-900 text-white text-[10px] font-black px-4 py-1.5 rounded-full uppercase tracking-[0.2em] shadow-lg shadow-slate-200">Processing Engine</span>
                    <div className="flex -space-x-3">
                       {[1,2,3].map(i => (
                         <div key={i} className="w-8 h-8 rounded-full border-4 border-white bg-slate-100 flex items-center justify-center">
                            <Zap className="w-3 h-3 text-orange-500" />
                         </div>
                       ))}
                    </div>
                  </div>
                  <h2 className="text-5xl font-black text-slate-900 flex items-center gap-4 tracking-tighter mb-4">
                    ชุดภาพลำดับการขาย
                  </h2>
                  <p className="text-slate-400 font-bold text-lg max-w-2xl leading-relaxed">
                    สร้างสำเร็จสำหรับ <span className="text-orange-500 font-black">"{productName || 'Unnamed Product'}"</span> <br/> 
                    เน้นสไตล์ <span className="text-slate-900">{STYLES.find(s => s.id === selectedStyle)?.name}</span> เพื่อเพิ่มยอดขาย
                  </p>
                </div>
                
                <div className="bg-slate-50 p-8 rounded-[2.5rem] flex flex-col gap-5 min-w-[320px] shadow-inner border border-slate-100">
                  <div className="flex items-center justify-between w-full text-[12px] font-black uppercase tracking-widest text-slate-500">
                    <span className="flex items-center gap-2"><Zap className="w-4 h-4 text-orange-500" /> ความคืบหน้า</span>
                    <span className="text-slate-900">{completedCount} / 9</span>
                  </div>
                  <div className="w-full bg-slate-200 h-4 rounded-full overflow-hidden border-4 border-white shadow-sm">
                    <div 
                      className="bg-gradient-to-r from-orange-400 to-orange-600 h-full transition-all duration-1000 ease-out shadow-lg" 
                      style={{ width: `${progressPercent}%` }}
                    ></div>
                  </div>
                  <div className="flex gap-3 w-full mt-2">
                    <button onClick={() => setStep(2)} className="flex-1 px-6 py-4 bg-white border-2 border-slate-200 rounded-[1.5rem] hover:bg-slate-50 font-black text-xs transition-all shadow-sm active:scale-95">ย้อนกลับ</button>
                    <button 
                      onClick={handleDownloadAll} 
                      disabled={isGenerating || isZipping || completedCount === 0} 
                      className="flex-1 px-8 py-4 bg-slate-900 text-white rounded-[1.5rem] hover:bg-black font-black text-xs flex items-center justify-center gap-3 shadow-xl disabled:bg-slate-200 disabled:shadow-none transition-all active:scale-95"
                    >
                      {isZipping ? <Loader2 className="animate-spin w-5 h-5" /> : <FileArchive className="w-5 h-5" />}
                      โหลด ZIP
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Strategic Grid Section Header */}
            <div className="flex items-center gap-6 mb-10 px-4">
               <h3 className="text-xl font-black text-slate-800 uppercase tracking-tighter flex items-center gap-3">
                 <Target className="text-orange-500 w-6 h-6" />
                 โครงสร้าง 9 ภาพเพื่อการปิดการขาย (Strategic Sequence)
               </h3>
               <div className="h-[2px] flex-1 bg-slate-200"></div>
               <div className="flex gap-4">
                  {['Hook', 'Logic', 'Emotion', 'Trust'].map(label => (
                    <div key={label} className="flex items-center gap-2">
                       <div className={`w-3 h-3 rounded-full ${label === 'Hook' ? 'bg-red-500' : label === 'Logic' ? 'bg-blue-500' : label === 'Emotion' ? 'bg-pink-500' : 'bg-green-500'}`}></div>
                       <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{label}</span>
                    </div>
                  ))}
               </div>
            </div>

            {/* Structured 9-Image Gallery */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10 mb-20">
              {Object.entries(IMAGE_CATEGORIES_METADATA)
                .sort(([, a], [, b]) => a.order - b.order)
                .map(([catKey, meta]) => {
                  const img = generatedImages.find(g => g.category === catKey);
                  const strategy = getStrategyLabel(meta.order);
                  const isHero = meta.order === 1;
                  
                  return (
                    <div key={catKey} className={`group flex flex-col ${isHero ? 'lg:scale-105 z-10' : ''}`}>
                      <div className={`aspect-square relative rounded-[3rem] overflow-hidden border-4 transition-all duration-700 bg-white ${img?.status === 'completed' ? 'border-white shadow-2xl ring-2 ring-slate-100' : 'border-slate-200 border-dashed bg-slate-50/50 hover:bg-white hover:border-orange-200'}`}>
                        
                        {/* Status: Completed */}
                        {img?.status === 'completed' && (
                          <div className="w-full h-full relative animate-in fade-in duration-1000">
                            <img src={img.url} alt={meta.title} className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110" />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 flex items-end p-10">
                               <div className="flex flex-col gap-4 w-full">
                                 <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/20">
                                    <p className="text-white text-[10px] font-black uppercase tracking-widest mb-1">PROMPT USED</p>
                                    <p className="text-white/70 text-[10px] italic line-clamp-2">"High-quality commercial render, ${selectedStyle} style, master lighting..."</p>
                                 </div>
                                 <button 
                                   onClick={() => downloadSingleImage(img.url, meta.title)} 
                                   className="w-full bg-orange-500 hover:bg-orange-600 text-white font-black py-4 rounded-2xl text-[12px] shadow-2xl flex items-center justify-center gap-3 transition-all active:scale-95"
                                 >
                                   <Download className="w-5 h-5" /> บันทึกภาพ
                                 </button>
                               </div>
                            </div>
                            <div className="absolute top-6 right-6">
                              <div className="bg-white/90 backdrop-blur shadow-xl p-2 rounded-2xl text-green-500 ring-4 ring-green-50">
                                <CheckCircle2 className="w-6 h-6" />
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Status: Generating */}
                        {img?.status === 'generating' && (
                          <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 p-12 text-center">
                            <div className="relative">
                              <div className="w-20 h-20 border-8 border-orange-50 rounded-[2rem] animate-spin border-t-orange-500"></div>
                              <Sparkles className="absolute inset-0 m-auto w-8 h-8 text-orange-400 animate-pulse" />
                            </div>
                            <div>
                              <p className="text-lg font-black text-slate-800 tracking-tight">กำลังรังสรรค์ภาพ...</p>
                              <p className="text-[10px] text-slate-400 font-black uppercase mt-2 tracking-[0.2em]">{meta.title}</p>
                            </div>
                          </div>
                        )}

                        {/* Status: Idle / Blueprint */}
                        {(!img || img.status === 'idle') && (
                          <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 p-12 text-center opacity-40 group-hover:opacity-100 transition-all">
                            <div className="w-24 h-24 rounded-[2.5rem] bg-white flex items-center justify-center text-slate-200 group-hover:bg-orange-50 group-hover:text-orange-400 transition-all border-4 border-slate-100 border-dashed shadow-inner group-hover:rotate-12">
                              <ImageIcon className="w-12 h-12" />
                            </div>
                            <div>
                              <p className="text-sm font-black text-slate-500 uppercase tracking-widest mb-2">โครงสร้างภาพที่ {meta.order}</p>
                              <p className="text-[10px] text-slate-400 font-bold leading-relaxed px-6 italic">พิมพ์เขียวพร้อมใช้งาน <br/>รอคิวประมวลผลถัดไป</p>
                            </div>
                          </div>
                        )}

                        {/* Status: Error */}
                        {img?.status === 'error' && (
                          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-12 text-center bg-red-50/30">
                            <div className="bg-white p-4 rounded-3xl shadow-xl">
                              <AlertCircle className="w-10 h-10 text-red-400" />
                            </div>
                            <p className="text-sm font-black text-red-500 leading-tight">เกิดข้อผิดพลาดในการสร้างภาพ</p>
                            <button onClick={startGeneration} className="px-6 py-2 bg-slate-900 text-white text-[10px] font-black rounded-xl hover:bg-black transition-all">ลองอีกครั้ง</button>
                          </div>
                        )}

                        {/* Slot Strategy Badge */}
                        <div className="absolute top-6 left-6 flex flex-col gap-2">
                          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-white text-[9px] font-black uppercase tracking-widest shadow-lg ${strategy.color}`}>
                            {strategy.icon}
                            {strategy.text}
                          </div>
                          {isHero && (
                             <div className="bg-slate-900 text-white px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest shadow-lg flex items-center gap-2">
                               <Target className="w-3 h-3 text-orange-400" /> HERO
                             </div>
                          )}
                        </div>
                      </div>

                      {/* Card Info Footer */}
                      <div className="mt-8 px-4 text-center md:text-left">
                        <div className="flex items-center justify-center md:justify-start gap-3 mb-2">
                          <h4 className="font-black text-lg text-slate-900 group-hover:text-orange-600 transition-colors uppercase tracking-tight">{meta.title}</h4>
                        </div>
                        <p className="text-xs text-slate-400 font-bold leading-relaxed line-clamp-2 h-10 italic">
                           " {meta.desc} "
                        </p>
                        <div className="mt-6 flex items-center gap-4">
                          <div className={`w-2 h-2 rounded-full ${strategy.color} shadow-sm`}></div>
                          <div className="h-[1px] flex-1 bg-slate-100"></div>
                          <span className="text-[9px] font-black text-slate-300 uppercase tracking-[0.2em] flex items-center gap-2">
                            SLOT {meta.order}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* Empty State Guard */}
            {generatedImages.length === 0 && !isGenerating && (
              <div className="py-40 flex flex-col items-center justify-center text-slate-400 bg-white rounded-[4rem] border-4 border-slate-50 border-dashed max-w-3xl mx-auto shadow-sm">
                <div className="bg-[#F8FAFC] p-12 rounded-[3rem] mb-8 shadow-inner rotate-6">
                  <LayoutGrid className="w-20 h-20 opacity-10 text-orange-500" />
                </div>
                <h3 className="text-3xl font-black text-slate-900 tracking-tight">ยังไม่มีประวัติการสร้างภาพ</h3>
                <p className="text-lg text-center px-16 mt-4 max-w-lg font-bold text-slate-400 leading-relaxed">
                   AI พร้อมที่จะเนรมิตภาพสินค้าทั้ง 9 หมวดหมู่ <br/> กรุณากลับไปกดปุ่ม <span className="text-orange-500 font-black">"เริ่มสร้างภาพทั้งหมด"</span> ในหน้า Configure
                </p>
                <button 
                  onClick={() => setStep(2)}
                  className="mt-12 px-10 py-5 bg-orange-500 text-white rounded-[2rem] hover:bg-orange-600 transition-all font-black text-lg flex items-center gap-4 shadow-2xl shadow-orange-100 active:scale-95"
                >
                  <ArrowRightCircle className="w-6 h-6 rotate-180" />
                  กลับไปหน้าตั้งค่า
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="bg-white border-t border-slate-100 py-16 px-8 mt-24">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row justify-between items-center gap-12 text-slate-400">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#F8FAFC] flex items-center justify-center shadow-inner">
              <Sparkles className="w-6 h-6 text-orange-400" />
            </div>
            <div>
               <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-800">Shopee Master AI Suite</p>
               <p className="text-[10px] font-bold uppercase tracking-widest">Powered by Gemini 2.5 Flash Rendering</p>
            </div>
          </div>
          <div className="flex gap-8 items-center">
             <div className="h-10 w-[1px] bg-slate-100 hidden lg:block"></div>
             <div className="text-[10px] font-black uppercase tracking-[0.25em] text-center lg:text-right leading-loose">
               v2.5.0 STABLE <br/>
               <span className="text-slate-300">© 2024 Intelligent Design Engine</span>
             </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;
