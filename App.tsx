/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/


import React, { useState, useCallback, useRef } from 'react';
import { generateTattooDesign, performVirtualTryOn, applyImageAdjustment } from './services/geminiService';
import Header from './components/Header';
import Spinner from './components/Spinner';
import StartScreen from './components/StartScreen';
import AdjustmentPanel from './components/AdjustmentPanel';
import { TattooMachineIcon, ImageIcon } from './components/icons';

// Helper to convert a data URL string to a File object
const dataURLtoFile = (dataurl: string, filename: string): File => {
    const arr = dataurl.split(',');
    if (arr.length < 2) throw new Error("Invalid data URL");
    const mimeMatch = arr[0].match(/:(.*?);/);
    if (!mimeMatch || !mimeMatch[1]) throw new Error("Could not parse MIME type from data URL");

    const mime = mimeMatch[1];
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while(n--){
        u8arr[n] = bstr.charCodeAt(n);
    }
    return new File([u8arr], filename, {type:mime});
}

type AppStep = 'START' | 'DESIGN' | 'TRY_ON' | 'DONE';

const App: React.FC = () => {
  const [step, setStep] = useState<AppStep>('START');
  const [tattooPrompt, setTattooPrompt] = useState<string>('');
  const [generatedTattoos, setGeneratedTattoos] = useState<string[]>([]);
  const [selectedTattoo, setSelectedTattoo] = useState<string | null>(null);
  const [tryOnImage, setTryOnImage] = useState<File | null>(null);
  const [bodyPart, setBodyPart] = useState<string>('Arm');
  const [finalImage, setFinalImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadingMessage, setLoadingMessage] = useState<string>('AI is working its magic...');
  const [error, setError] = useState<string | null>(null);
  const [showBookingModal, setShowBookingModal] = useState(false);
  
  const tryOnUploaderRef = useRef<HTMLInputElement>(null);

  const handleStart = () => setStep('DESIGN');

  const handleGenerateTattoo = async () => {
    if (!tattooPrompt.trim()) {
      setError('Please describe the tattoo you want to create.');
      return;
    }
    setIsLoading(true);
    setLoadingMessage('Generating tattoo concepts...');
    setError(null);
    setGeneratedTattoos([]);
    setSelectedTattoo(null);

    try {
      const designs = await generateTattooDesign(tattooPrompt);
      setGeneratedTattoos(designs);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
      setError(`Failed to generate designs. ${errorMessage}`);
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };
  
  const handleVirtualTryOn = async () => {
    if (!selectedTattoo || !tryOnImage) {
        setError('Please select a tattoo design and upload an image to try it on.');
        return;
    }
    setIsLoading(true);
    setLoadingMessage('Applying tattoo to your photo...');
    setError(null);

    try {
        const tattooImageFile = dataURLtoFile(selectedTattoo, 'tattoo.png');
        const finalImageUrl = await performVirtualTryOn(tryOnImage, tattooImageFile, bodyPart);
        setFinalImage(finalImageUrl);
        setStep('DONE');
    } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
        setError(`Failed to perform virtual try-on. ${errorMessage}`);
        console.error(err);
    } finally {
        setIsLoading(false);
    }
  };
  
  const handleApplyAdjustment = async (prompt: string) => {
    if (!finalImage) {
        setError('No final image to adjust.');
        return;
    }
    setIsLoading(true);
    setLoadingMessage('Applying adjustment...');
    setError(null);
    try {
        const imageFile = dataURLtoFile(finalImage, 'final-image.png');
        const adjustedImageUrl = await applyImageAdjustment(imageFile, prompt);
        setFinalImage(adjustedImageUrl);
    } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
        setError(`Failed to apply adjustment. ${errorMessage}`);
        console.error(err);
    } finally {
        setIsLoading(false);
    }
  };

  const handleSelectTryOnImage = (files: FileList | null) => {
    if (files && files[0]) {
      setTryOnImage(files[0]);
      setStep('TRY_ON');
    }
  };
  
  const handleReset = () => {
    setStep('DESIGN');
    setTattooPrompt('');
    setGeneratedTattoos([]);
    setSelectedTattoo(null);
    setTryOnImage(null);
    setFinalImage(null);
    setError(null);
    setShowBookingModal(false);
    setBodyPart('Arm');
  };
  
  const BookingModal: React.FC<{onClose: () => void}> = ({onClose}) => {
    const [isSubmitted, setIsSubmitted] = useState(false);
    
    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitted(true);
    }
    
    return (
      <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center animate-fade-in backdrop-blur-sm" onClick={onClose}>
        <div className="bg-gray-900 border border-amber-500/20 rounded-xl shadow-2xl shadow-amber-500/10 p-8 w-full max-w-lg m-4" onClick={e => e.stopPropagation()}>
          {isSubmitted ? (
            <div className="text-center">
                <h2 className="text-3xl font-bold text-amber-400 mb-4">Request Sent!</h2>
                <p className="text-gray-300 mb-6">Thank you for your interest. Our studio will review your design and get in touch with you shortly to discuss the next steps.</p>
                <button
                    onClick={onClose}
                    className="bg-amber-500 hover:bg-amber-600 text-gray-900 font-bold py-3 px-8 rounded-lg text-lg transition-colors"
                >
                    Close
                </button>
            </div>
          ) : (
            <>
              <h2 className="text-3xl font-bold text-amber-400 mb-2">Book a Consultation</h2>
              <p className="text-gray-400 mb-6">Let's make your design a reality. Fill out the form below.</p>
              <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                      <label htmlFor="name" className="block text-sm font-medium text-gray-300">Full Name</label>
                      <input type="text" id="name" required className="mt-1 block w-full bg-gray-800 border-gray-600 rounded-md shadow-sm py-3 px-4 text-white focus:outline-none focus:ring-amber-500 focus:border-amber-500" />
                  </div>
                  <div>
                      <label htmlFor="email" className="block text-sm font-medium text-gray-300">Email Address</label>
                      <input type="email" id="email" required className="mt-1 block w-full bg-gray-800 border-gray-600 rounded-md shadow-sm py-3 px-4 text-white focus:outline-none focus:ring-amber-500 focus:border-amber-500" />
                  </div>
                  <div>
                      <label htmlFor="message" className="block text-sm font-medium text-gray-300">Message (Optional)</label>
                      <textarea id="message" rows={3} className="mt-1 block w-full bg-gray-800 border-gray-600 rounded-md shadow-sm py-3 px-4 text-white focus:outline-none focus:ring-amber-500 focus:border-amber-500" placeholder="Any details about placement, size, etc."></textarea>
                  </div>
                  <button type="submit" className="w-full bg-gradient-to-br from-amber-500 to-yellow-500 text-gray-900 font-bold py-4 px-6 rounded-lg transition-all duration-300 ease-in-out shadow-lg shadow-amber-500/20 hover:shadow-xl hover:shadow-amber-500/40 text-lg">Send Consultation Request</button>
              </form>
            </>
          )}
        </div>
      </div>
    );
  };


  const renderContent = () => {
    if (step === 'START') {
      return <StartScreen onStart={handleStart} />;
    }
    
    if (error) {
       return (
           <div className="text-center animate-fade-in bg-red-500/10 border border-red-500/20 p-8 rounded-lg max-w-2xl mx-auto flex flex-col items-center gap-4">
            <h2 className="text-2xl font-bold text-red-300">An Error Occurred</h2>
            <p className="text-md text-red-400">{error}</p>
            <button
                onClick={() => setError(null)}
                className="bg-red-500 hover:bg-red-600 text-white font-bold py-2 px-6 rounded-lg text-md transition-colors"
              >
                Try Again
            </button>
          </div>
        );
    }

    return (
      <div className="w-full max-w-7xl mx-auto flex flex-col items-center gap-8 animate-fade-in">
        {isLoading && (
            <div className="fixed inset-0 bg-black/80 z-50 flex flex-col items-center justify-center gap-4 animate-fade-in backdrop-blur-sm">
                <Spinner />
                <p className="text-gray-300 text-lg">{loadingMessage}</p>
            </div>
        )}
        {showBookingModal && <BookingModal onClose={() => setShowBookingModal(false)} />}

        {/* Step 1: Design Generation */}
        <div className="w-full bg-black/20 border border-amber-500/10 rounded-xl p-6 shadow-2xl shadow-amber-800/5">
            <div className="flex items-center gap-4 mb-4">
                <div className="flex-shrink-0 w-12 h-12 rounded-full bg-amber-500/20 border-2 border-amber-500/50 flex items-center justify-center text-amber-400 font-bold text-2xl">1</div>
                <h2 className="text-3xl font-bold text-amber-400 tracking-wide">Describe Your Tattoo</h2>
            </div>
            <form onSubmit={(e) => { e.preventDefault(); handleGenerateTattoo(); }} className="w-full flex items-center gap-3">
                <input
                    type="text"
                    value={tattooPrompt}
                    onChange={(e) => setTattooPrompt(e.target.value)}
                    placeholder="e.g., A photorealistic lion with a geometric crown"
                    className="flex-grow bg-gray-800 border border-gray-600 text-gray-200 rounded-lg p-5 text-lg focus:ring-2 focus:ring-amber-500 focus:outline-none transition w-full"
                    disabled={isLoading || step === 'DONE'}
                />
                <button 
                    type="submit"
                    className="bg-gradient-to-br from-amber-500 to-yellow-500 text-gray-900 font-bold py-5 px-8 text-lg rounded-lg transition-all duration-300 ease-in-out shadow-lg shadow-amber-500/20 hover:shadow-xl hover:shadow-amber-500/40 hover:-translate-y-px active:scale-95 active:shadow-inner disabled:from-gray-600 disabled:to-gray-500 disabled:shadow-none disabled:cursor-not-allowed disabled:transform-none"
                    disabled={isLoading || !tattooPrompt.trim() || step === 'DONE'}
                >
                    Generate
                </button>
            </form>
        </div>

        {/* Design Gallery */}
        {generatedTattoos.length > 0 && (
          <div className="w-full animate-fade-in">
            <h3 className="text-2xl font-semibold text-center text-gray-300 mb-4">Select Your Favorite Design</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {generatedTattoos.map((tattoo, index) => (
                <div key={index} className="relative group" onClick={() => step !== 'DONE' && setSelectedTattoo(tattoo)}>
                  <img src={tattoo} alt={`Generated tattoo ${index + 1}`} className={`w-full h-auto object-cover rounded-lg aspect-square transition-all duration-300 ${step !== 'DONE' ? 'cursor-pointer' : ''} ${selectedTattoo === tattoo ? 'ring-4 ring-amber-500 scale-105 shadow-2xl shadow-amber-500/30' : 'hover:scale-105 hover:shadow-xl'}`} />
                  {selectedTattoo !== tattoo && step !== 'DONE' && <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity rounded-lg"><p className="text-white font-bold text-lg">Select</p></div>}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Step 2: Virtual Try-On */}
        {selectedTattoo && step !== 'DONE' && (
            <div className="w-full bg-black/20 border border-amber-500/10 rounded-xl p-6 shadow-2xl shadow-amber-800/5 animate-fade-in mt-4">
                <div className="flex items-center gap-4 mb-6">
                    <div className="flex-shrink-0 w-12 h-12 rounded-full bg-amber-500/20 border-2 border-amber-500/50 flex items-center justify-center text-amber-400 font-bold text-2xl">2</div>
                    <h2 className="text-3xl font-bold text-amber-400 tracking-wide">Virtual Try-On</h2>
                </div>
                
                <div className="grid lg:grid-cols-2 gap-8 items-start">
                    {/* Left Column: Controls */}
                    <div className="flex flex-col gap-8">
                        {/* Body Part Selection */}
                        <div>
                            <h3 className="text-lg font-semibold text-gray-200 mb-3">
                                <span className="font-bold text-amber-400">Step 1:</span> Choose the Body Part
                            </h3>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                {['Arm', 'Back', 'Leg', 'Chest', 'Shoulder'].map(part => (
                                    <button
                                        key={part}
                                        onClick={() => setBodyPart(part)}
                                        className={`py-3 px-2 text-center rounded-lg text-sm font-semibold transition-all duration-200 active:scale-95 disabled:opacity-50 ${
                                            bodyPart === part 
                                            ? 'bg-gradient-to-br from-amber-600 to-amber-500 text-white shadow-md shadow-amber-500/20' 
                                            : 'bg-white/10 hover:bg-white/20 text-gray-200'
                                        }`}
                                    >
                                        {part}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Photo Upload Section */}
                        <div>
                            <h3 className="text-lg font-semibold text-gray-200 mb-3">
                               <span className="font-bold text-amber-400">Step 2:</span> Upload Your Photo
                            </h3>
                            <p className="text-gray-400 text-sm mb-4">Upload a clear, well-lit photo of your <span className="font-bold text-amber-400">{bodyPart.toLowerCase()}</span>.</p>
                            <input type="file" ref={tryOnUploaderRef} className="hidden" accept="image/*" onChange={(e) => handleSelectTryOnImage(e.target.files)} />
                            <button
                              onClick={() => tryOnUploaderRef.current?.click()}
                              className="w-full bg-gray-700 hover:bg-gray-600 text-white font-bold py-4 px-6 rounded-lg transition-colors text-lg"
                            >
                                {tryOnImage ? 'Change Photo' : 'Upload Photo'}
                            </button>
                            {tryOnImage && (
                                <button
                                    onClick={handleVirtualTryOn}
                                    disabled={isLoading}
                                    className="w-full mt-4 bg-gradient-to-br from-amber-500 to-yellow-500 text-gray-900 font-bold py-4 px-6 rounded-lg transition-all duration-300 ease-in-out shadow-lg shadow-amber-500/20 hover:shadow-xl hover:shadow-amber-500/40 text-lg disabled:from-gray-600 disabled:cursor-not-allowed"
                                >
                                    Apply Tattoo
                                </button>
                            )}
                        </div>
                    </div>
                    
                    {/* Right Column: Preview */}
                    <div 
                      className="w-full h-96 bg-gray-900/50 rounded-lg border-2 border-dashed border-gray-600 flex items-center justify-center overflow-hidden cursor-pointer hover:border-amber-500 transition-colors"
                      onClick={() => tryOnUploaderRef.current?.click()}
                    >
                        {tryOnImage ? 
                          <img src={URL.createObjectURL(tryOnImage)} alt="For try-on" className="w-full h-full object-contain" /> :
                          <div className="text-center text-gray-500 flex flex-col items-center gap-2">
                            <ImageIcon className="w-12 h-12" />
                            <p className="font-semibold">Click to upload your photo</p>
                            <p className="text-sm">Your photo will appear here</p>
                          </div>
                        }
                    </div>
                </div>
            </div>
        )}
        
        {step === 'DONE' && finalImage && (
            <div className="w-full max-w-4xl flex flex-col items-center gap-8 animate-fade-in mt-4">
              <div className="w-full bg-black/20 border border-green-500/20 rounded-xl p-6 shadow-2xl shadow-green-800/5 text-center">
                <h2 className="text-3xl font-bold text-green-400 tracking-wide mb-2">Your Tattoo is Ready!</h2>
                <p className="text-gray-300 mb-4">Here's your virtual try-on. You can make adjustments to the photo below.</p>
                <div className="w-full aspect-square bg-gray-900 rounded-lg overflow-hidden flex items-center justify-center mx-auto max-w-lg">
                    <img src={finalImage} alt="Final tattoo try-on" className="max-w-full max-h-full object-contain" />
                </div>
              </div>

              <div className="w-full">
                <AdjustmentPanel
                    onApplyAdjustment={handleApplyAdjustment}
                    isLoading={isLoading}
                />
              </div>
              
              <div className="w-full bg-black/20 border border-amber-500/10 rounded-xl p-6 shadow-2xl shadow-amber-800/5 text-center">
                <h3 className="text-2xl font-bold text-gray-200 tracking-wide mb-4">Happy with the result?</h3>
                <p className="text-gray-300 mb-6">Take the next step and discuss this with a professional artist.</p>
                <div className="flex flex-col sm:flex-row justify-center gap-4">
                    <button
                      onClick={() => setShowBookingModal(true)}
                      className="bg-gradient-to-br from-green-500 to-teal-500 text-white font-bold py-4 px-10 rounded-lg transition-all duration-300 ease-in-out shadow-lg shadow-green-500/20 hover:shadow-xl hover:shadow-green-500/40 text-lg"
                    >
                        Book a Consultation
                    </button>
                    <button
                      onClick={handleReset}
                      className="bg-gray-700 hover:bg-gray-600 text-white font-bold py-4 px-10 rounded-lg transition-colors text-lg"
                    >
                        Start New Design
                    </button>
                </div>
              </div>
            </div>
        )}
      </div>
    );
  };
  
  return (
    <div className="min-h-screen text-gray-100 flex flex-col">
      <Header onReset={handleReset}/>
      <main className={`flex-grow w-full max-w-[1600px] mx-auto p-4 md:p-8 flex justify-center ${step === 'START' ? 'items-center' : 'items-start'}`}>
        {renderContent()}
      </main>
    </div>
  );
};

export default App;