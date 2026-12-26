'use client';

import { useEffect, useMemo, useState } from 'react';
import { FileText, Save, UploadCloud, X } from 'lucide-react';
import { buildQuoteKey, buildQuotePdf, buildZip } from '../lib/quote-package';
import { readProjectAddress } from '../lib/project-address';
import './project-address.css';
import { trackQuoteSuccess } from '../lib/analytics';
import { PROJECT_TYPES, readQuoteOptions, quoteOptionsError } from '../lib/quote-options';

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const MAX_FILES = 10;
const ACCEPTED_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

export default function QuoteForm({ isCloset, setIsCloset }){
  const [files, setFiles] = useState([]);
  const [status, setStatus] = useState({ type: '', message: '' });
  const [submitting, setSubmitting] = useState(false);
  const [projectType, setProjectType] = useState(isCloset ? 'Closet / wardrobe' : '');
  const [inventoryService, setInventoryService] = useState('');
  const [closetScan, setClosetScan] = useState(false);
  const closetScanEligible = projectType === 'Kitchen' && inventoryService === 'Yes';
  const previews = useMemo(() => files.map((file) => ({ file, url: file.type.startsWith('image/') ? URL.createObjectURL(file) : '' })), [files]);

  useEffect(() => () => previews.forEach((preview) => preview.url && URL.revokeObjectURL(preview.url)), [previews]);
  useEffect(() => {
    setProjectType(current => isCloset ? 'Closet / wardrobe' : current === 'Closet / wardrobe' ? '' : current);
  }, [isCloset]);
  useEffect(() => { if (!closetScanEligible) setClosetScan(false); }, [closetScanEligible]);

  function chooseFiles(fileList) {
    const selected = Array.from(fileList || []);
    const combined = [...files, ...selected].filter((file, index, all) => all.findIndex((item) => item.name === file.name && item.size === file.size && item.lastModified === file.lastModified) === index);
    const invalid = combined.find((file) => !ACCEPTED_TYPES.includes(file.type));
    const totalSize = combined.reduce((sum, file) => sum + file.size, 0);

    if (combined.length > MAX_FILES) {
      setStatus({ type: 'error', message: `Please upload no more than ${MAX_FILES} files.` });
      return;
    }
    if (invalid) {
      setStatus({ type: 'error', message: 'Please upload PDF, JPG, PNG, or WEBP files only.' });
      return;
    }
    if (totalSize > MAX_UPLOAD_BYTES) {
      setStatus({ type: 'error', message: 'Your combined attachments must be 4 MB or less.' });
      return;
    }

    setFiles(combined);
    setStatus({ type: '', message: '' });
  }

  async function saveQuoteCopy(event) {
    const form = event.currentTarget.form;
    const formData = new FormData(form);
    const optionError = quoteOptionsError(formData);
    if (optionError) { setStatus({ type: 'error', message: optionError }); return; }
    const submission = {
      name: formData.get('name'), email: formData.get('email'), phone: formData.get('phone'), address: readProjectAddress(formData),
      isCloset: formData.get('isCloset') === 'Yes' ? 'Yes' : 'No', closetType: formData.get('closetType') || 'Not selected',
      designAssistance: formData.get('designAssistance') === 'Yes' ? 'Yes' : 'No', inventoryService: formData.get('inventoryService') === 'Yes' ? 'Yes' : 'No',
      expeditedService: formData.get('expeditedService') === 'Yes' ? 'Yes' : 'No',
      demoKitchenPrepService: formData.get('demoKitchenPrepService') === 'Yes' ? 'Yes' : 'No', details: formData.get('details'),
      ...readQuoteOptions(formData),
    };
    if (!submission.name) {
      setStatus({ type: 'error', message: 'Enter the customer name before saving a copy.' });
      return;
    }
    if (!submission.address) {
      setStatus({ type: 'error', message: 'Enter the full project address before saving a copy.' });
      return;
    }
    const quoteKey = buildQuoteKey(submission);
    const pdf = buildQuotePdf(submission, files.map((file) => file.name));
    const entries = [{ name: `${quoteKey}.pdf`, content: pdf }];
    for (const file of files) entries.push({ name: file.name, content: new Uint8Array(await file.arrayBuffer()) });
    const archive = buildZip(entries);
    const url = URL.createObjectURL(new Blob([archive], { type: 'application/zip' }));
    const link = document.createElement('a');
    link.href = url; link.download = `${quoteKey}-quote-package.zip`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus({ type: 'success', message: 'Saved a ZIP containing the quote PDF and all uploaded files.' });
  }

  async function submitQuote(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setSubmitting(true);
    setStatus({ type: '', message: '' });

    const formData = new FormData(form);
    const optionError = quoteOptionsError(formData);
    if (optionError) {
      setStatus({ type: 'error', message: optionError }); setSubmitting(false); return;
    }
    if (!readProjectAddress(formData)) {
      setStatus({ type: 'error', message: 'Enter the street address, city, two-letter state, and valid ZIP code.' });
      setSubmitting(false);
      return;
    }
    formData.delete('plans');
    files.forEach((file) => formData.append('plans', file));

    try {
      const response = await fetch('/api/quote', { method: 'POST', body: formData });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Your request could not be sent.');

      trackQuoteSuccess(formData, result);
      form.reset();
      setIsCloset(false);
      setProjectType(''); setInventoryService(''); setClosetScan(false);
      setFiles([]);
      setStatus({ type: 'success', message: 'Thank you. Your quote request and attachments were sent to SKI.' });
    } catch (error) {
      setStatus({ type: 'error', message: error.message });
    } finally {
      setSubmitting(false);
    }
  }

  return <form className="quoteForm" onSubmit={submitQuote}>
    <input type="hidden" name="quoteOptionsVersion" value="2" />
    <input type="hidden" name="isCloset" value={isCloset ? 'Yes' : 'No'} />
    <h3>Request a free quote</h3>
    <label className="uploadBox" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); chooseFiles(event.dataTransfer.files); }}>
      <UploadCloud size={26} aria-hidden="true"/>
      <span className="quoteUploadText"><strong>Upload plans or photos</strong><small>PDF, JPG, PNG or WEBP &middot; Up to 10 files, 4 MB total</small></span>
      <input type="file" name="plans" accept=".pdf,.jpg,.jpeg,.png,.webp" multiple onChange={(event) => { chooseFiles(event.target.files); event.target.value = ''; }} />
    </label>

    {files.length > 0 && <div className="filePreviewGrid">{previews.map(({ file, url }) => <article key={`${file.name}-${file.size}`}><div className="filePreview">{url ? <img src={url} alt=""/> : <FileText size={30}/>}</div><span title={file.name}>{file.name}</span><button type="button" aria-label={`Remove ${file.name}`} onClick={() => setFiles((current) => current.filter((item) => item !== file))}><X size={15}/></button></article>)}</div>}

    <div className="quoteContactFields">
      <input name="name" aria-label="Full name" placeholder="Full Name" autoComplete="name" required/>
      <input name="email" aria-label="Email address" type="email" placeholder="Email Address" autoComplete="email" required/>
      <input name="phone" aria-label="Phone number" type="tel" placeholder="Phone Number" autoComplete="tel" required/>
    </div>
    <fieldset className="quoteAddress">
      <legend>Project address (required)</legend>
      <input name="projectStreet" aria-label="Street address, including unit if applicable" placeholder="Street address, including unit" autoComplete="address-line1" maxLength={180} required/>
      <div className="quoteAddressLocality">
        <input name="projectCity" aria-label="City" placeholder="City" autoComplete="address-level2" maxLength={80} required/>
        <input name="projectState" aria-label="Two-letter state code" placeholder="State" autoComplete="address-level1" autoCapitalize="characters" pattern="[A-Za-z]{2}" maxLength={2} required/>
        <input name="projectZip" aria-label="ZIP code" placeholder="ZIP code" autoComplete="postal-code" inputMode="numeric" pattern="[0-9]{5}(-[0-9]{4})?" maxLength={10} required/>
      </div>
    </fieldset>

    <div className="quoteProjectFields">
    <fieldset className="projectQuestions">
      <legend>A few quick questions</legend>
      <label className="quoteProjectType"><span>What type of project are you planning?</span><select name="projectType" aria-label="What type of project are you planning?" value={projectType} required onChange={(event) => { setProjectType(event.target.value); setIsCloset(event.target.value === 'Closet / wardrobe'); }}><option value="" disabled>Select your project type</option>{PROJECT_TYPES.map(type => <option key={type} value={type}>{type}</option>)}</select></label>
      {isCloset && <div className="closetChoice"><span>Select the closet type:</span>{['Reach-in Closet', 'Small Walk-in Closet', 'Large Walk-in Closet', 'Master Bedroom Boutique-style'].map((type) => <label key={type}><input type="radio" name="closetType" value={type} required={isCloset}/><span>{type}</span></label>)}<label className="designAssistance"><input type="checkbox" name="designAssistance" value="Yes"/><span>Do you need closet design assistance?</span></label></div>}
      <fieldset className="inventoryQuestion"><legend>Would you like SKI to perform inventory for you?</legend><label><input type="radio" name="inventoryService" value="Yes" checked={inventoryService === 'Yes'} required onChange={() => setInventoryService('Yes')} /><span>Yes, please perform inventory.</span></label><label><input type="radio" name="inventoryService" value="No" checked={inventoryService === 'No'} required onChange={() => setInventoryService('No')} /><span>No, I will handle inventory.</span></label></fieldset>
      <div aria-live="polite">
        {inventoryService === 'No' && <div className="inventoryReminder"><strong>Keeping your project on track</strong><p>You’re welcome to handle inventory yourself. Please check that all required pieces are ready before installation, as missing pieces can significantly delay your project and may result in additional trip fees. A careful check ahead of time helps us keep your installation moving smoothly.</p></div>}
        {closetScanEligible && <div className="complimentaryClosetOffer"><label><input type="checkbox" name="complimentaryClosetScanDesign" value="Yes" checked={closetScan} onChange={event => setClosetScan(event.target.checked)} /><span>Would you like a complimentary closet scan and design performed during our visit?</span></label><p>Included at no charge during your kitchen inventory visit.</p></div>}
      </div>
      <label><input type="checkbox" name="expeditedService" value="Yes"/><span>Do you need expedited services?</span></label>
      <label><input type="checkbox" name="demoKitchenPrepService" value="Yes"/><span>Do you need demo and/or kitchen prep services?</span></label>
    </fieldset>

    <label className="quoteNotes">Project notes <span>(optional)</span>
      <textarea name="details" rows="3"/>
    </label>
    </div>
    <input className="honeypot" type="text" name="companyWebsite" tabIndex="-1" autoComplete="off" aria-hidden="true"/>
    <div className="formActions"><button type="submit" disabled={submitting}>{submitting ? 'SENDING...' : 'GET MY FREE QUOTE'}</button><button className="saveQuoteButton" type="button" onClick={saveQuoteCopy} title="Download the quote PDF and all selected files in one ZIP"><Save size={18}/> SAVE A COPY</button></div>
    {status.message && <p className={`formStatus ${status.type}`} role="status">{status.message}</p>}
  </form>
}
