import React,{useEffect,useRef,useState}from'react';
import{Camera,X,ScanLine,CheckCircle2,Plus}from'lucide-react';
import{BrowserMultiFormatReader}from'@zxing/browser';
import{BarcodeFormat,DecodeHintType,NotFoundException}from'@zxing/library';

const FORMATS=[BarcodeFormat.DATA_MATRIX,BarcodeFormat.EAN_13,BarcodeFormat.EAN_8,BarcodeFormat.UPC_A,BarcodeFormat.UPC_E,BarcodeFormat.CODE_128,BarcodeFormat.CODE_39,BarcodeFormat.ITF,BarcodeFormat.QR_CODE];
const formatName=format=>({[BarcodeFormat.DATA_MATRIX]:'data_matrix',[BarcodeFormat.EAN_13]:'ean_13',[BarcodeFormat.EAN_8]:'ean_8',[BarcodeFormat.UPC_A]:'upc_a',[BarcodeFormat.UPC_E]:'upc_e',[BarcodeFormat.CODE_128]:'code_128',[BarcodeFormat.CODE_39]:'code_39',[BarcodeFormat.ITF]:'itf',[BarcodeFormat.QR_CODE]:'qr_code'}[format]||'unknown');
const cleanValue=value=>String(value??'').replace(/^\uFEFF/,'').trim();

export default function BarcodeScanner({onDetected,onClose,onScanResult,title='Сканировать код',hint='Наведите камеру на EAN, QR или Data Matrix'}){
 const videoRef=useRef(null),streamRef=useRef(null),controlsRef=useRef(null),readerRef=useRef(null),candidateRef=useRef(null),onDetectedRef=useRef(onDetected),onScanResultRef=useRef(onScanResult);
 const[error,setError]=useState(''),[ready,setReady]=useState(false),[candidate,setCandidate]=useState(null);
 useEffect(()=>{onDetectedRef.current=onDetected;onScanResultRef.current=onScanResult},[onDetected,onScanResult]);
 useEffect(()=>{
  let alive=true,nativeScanTimer=null;
  const stop=()=>{
   if(nativeScanTimer!==null)clearTimeout(nativeScanTimer);
   try{controlsRef.current?.stop()}catch{}
   controlsRef.current=null;
   try{readerRef.current?.reset()}catch{}
   readerRef.current=null;
   streamRef.current?.getTracks().forEach(track=>track.stop());
   streamRef.current=null;
  };
  const capture=(value,format)=>{
   const clean=cleanValue(value);
   if(!alive||candidateRef.current||!clean)return;
   const found={value:clean,format,isDataMatrix:format==='data_matrix',isQr:format==='qr_code'};
   candidateRef.current=found;
   setCandidate(found);
   onScanResultRef.current?.(found);
   // A POS scan should immediately add the decoded code to the active order.
   // Do not require a second tap on the confirmation button.
   onDetectedRef.current?.(clean,found);
  };
  (async()=>{
   try{
    if(!navigator.mediaDevices?.getUserMedia)throw new Error('Камера недоступна. Откройте CIA POS через HTTPS.');
    const stream=await navigator.mediaDevices.getUserMedia({video:{
     facingMode:{ideal:'environment'},
     width:{ideal:1920},
     height:{ideal:1080},
     focusMode:{ideal:'continuous'}
    },audio:false});
    if(!alive){stream.getTracks().forEach(track=>track.stop());return}
    streamRef.current=stream;
    const track=stream.getVideoTracks()[0];
    try{
     const capabilities=track?.getCapabilities?.();
     if(capabilities?.focusMode?.includes?.('continuous')){
      await track.applyConstraints({advanced:[{focusMode:'continuous'}]});
     }
    }catch{}
    const video=videoRef.current;
    if(!video)throw new Error('Не найден видеопоток камеры.');
    video.srcObject=stream;
    await video.play();
    if(!alive)return;
    setReady(true);

    // Use the browser's native detector when available (often faster on Android),
    // while keeping ZXing as a fallback for browsers without BarcodeDetector.
    const NativeDetector=window.BarcodeDetector;
    let nativeStarted=false;
    if(NativeDetector?.getSupportedFormats){
     try{
      const supported=await NativeDetector.getSupportedFormats();
      const requested=['ean_13','ean_8','upc_a','upc_e','code_128','code_39','itf','qr_code','data_matrix'];
      const nativeFormats=requested.filter(format=>supported.includes(format));
      if(nativeFormats.length){
       const detector=new NativeDetector({formats:nativeFormats});
       nativeStarted=true;
       const scanNative=async()=>{
        if(!alive||candidateRef.current)return;
        try{
         if(video.readyState>=2){
          const results=await detector.detect(video);
          if(results?.length)capture(results[0].rawValue,results[0].format);
         }
        }catch{}
        if(alive&&!candidateRef.current)nativeScanTimer=setTimeout(scanNative,120);
       };
       scanNative();
      }
     }catch{nativeStarted=false}
    }

    // Run ZXing only as a fallback. Running two decoders on the same phone
    // camera at once can overload slower Android devices and delay recognition.
    if(!nativeStarted){
     const hints=new Map();
     hints.set(DecodeHintType.POSSIBLE_FORMATS,FORMATS);
     hints.set(DecodeHintType.TRY_HARDER,true);
     const reader=new BrowserMultiFormatReader(hints,180);
     readerRef.current=reader;
     controlsRef.current=await reader.decodeFromVideoElement(video,(result,scanError)=>{
      if(!alive||candidateRef.current)return;
      if(result)capture(result.getText(),formatName(result.getBarcodeFormat()));
      else if(scanError&&!(scanError instanceof NotFoundException)&&alive){
       setError('Ошибка распознавания: '+(scanError.message||'неизвестная ошибка'));
      }
     });
    }
   }catch(e){
    if(alive){setReady(false);setError(e?.message||'Не удалось открыть камеру')}
   }
  })();
  return()=>{alive=false;stop()};
 },[]);
 const confirm=()=>{if(!candidateRef.current)return;const found=candidateRef.current;onDetectedRef.current?.(found.value,found)};
 return <div className="barcode-scanner-bg"><div className="barcode-scanner">
  <div className="barcode-scanner-head"><span><ScanLine/> {title}</span><button type="button" onClick={onClose}><X/></button></div>
  <div className="barcode-camera">
   <video ref={videoRef} playsInline muted autoPlay/>
   <div className="barcode-frame"><i/><i/><i/><i/></div>
   {candidate&&<div style={{position:'absolute',left:12,right:12,bottom:12,zIndex:3,background:'rgba(12,24,38,.94)',border:'1px solid #35c98b',borderRadius:12,padding:'12px 14px',textAlign:'center',boxShadow:'0 4px 18px rgba(0,0,0,.35)'}}>
    <div style={{color:'#55e0a4',fontWeight:800,fontSize:13}}>✓ КОД РАСПОЗНАН</div>
    <div style={{fontSize:22,fontWeight:800,letterSpacing:1,overflowWrap:'anywhere',marginTop:5}}>{candidate.value}</div>
    <div style={{fontSize:11,color:'#b7c4d2',marginTop:3}}>{candidate.format}</div>
   </div>}
   {!ready&&!error&&<div className="barcode-camera-state"><Camera/>Открываем камеру…</div>}
   {error&&<div className="barcode-camera-state error">{error}</div>}
  </div>
  {candidate?<>
   <div style={{padding:'14px 18px 4px',textAlign:'center'}}>
    <div style={{display:'flex',alignItems:'center',justifyContent:'center',gap:7,color:'#18794e',fontWeight:700}}><CheckCircle2 size={18}/> Код найден</div>
    <div style={{fontSize:19,fontWeight:700,letterSpacing:1,marginTop:8,overflowWrap:'anywhere'}}>{candidate.value}</div>
    <small style={{color:'#9fb0c2'}}>{candidate.format}</small>
   </div>
   <div style={{display:'flex',gap:10,padding:'14px 18px 18px'}}>
    <button type="button" onClick={()=>{candidateRef.current=null;setCandidate(null)}} style={{flex:1,padding:13,borderRadius:10,border:'1px solid #64748b',background:'transparent',color:'inherit'}}>Сканировать снова</button>
    <button type="button" onClick={confirm} style={{flex:1,padding:13,borderRadius:10,border:0,background:'#18794e',color:'#fff',fontWeight:700,display:'flex',alignItems:'center',justifyContent:'center',gap:7}}><Plus size={17}/> Добавить товар</button>
   </div>
  </>:<p style={{padding:'0 18px 16px',textAlign:'center'}}>{error?'Закройте окно и проверьте разрешение камеры.':ready?'Камера активна. Поднесите штрихкод ближе и держите неподвижно, пока камера сфокусируется.':hint}</p>}
 </div></div>;
}
