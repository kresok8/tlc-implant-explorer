import { BottomSheet } from "./BottomSheet";
import { APEX_TO_CANAL_MM } from "../three/siteFrame";

export function InfoSheet() {
  return (
    <BottomSheet title="TLC Implant Explorer">
      <div className="info">
        <p>Experimental interactive dental education project. Built as a rapid AI-assisted side project to show how quickly modern tooling can create interactive surgical visualisation for a phone.</p>
        <p>Representative case: FDI 46, healed site, Straumann® TLC tissue-level implant Ø4.5 × 10 mm RT, medium-bone drilling workflow.</p>
        <h4>Protocol source</h4>
        <p className="small">Drill sequence, speeds and article numbers follow the Straumann® TLC Implant System Technical Information 705650/en (12/2024), section 5.2.3 "Workflow for TLC Ø4.5 mm" and section 8 soft-tissue management. Anaesthesia and suturing steps are general surgical practice, not manufacturer protocol.</p>
        <h4>3D anatomy</h4>
        <p className="small">Mandible, maxillary alveolar process, teeth, inferior alveolar canals and sinus floors are derived from ToothFairy3 case F_026 (Bolelli F, Lumetti L, Vinayahalingam S et al., University of Modena and Reggio Emilia, <a href="https://ditto.ing.unimore.it/toothfairy3/" target="_blank" rel="noreferrer">ditto.ing.unimore.it/toothfairy3</a>), a segmented CBCT of one adult, released under <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>. Surface meshes were obtained through the OMF Atlas import pipeline (choxos/OMFAtlas, MIT). The derived meshes in this app are redistributed under CC BY-SA 4.0. Tooth 46 was removed and the ridge re-modelled as healed; gingiva, nerves, implant and instruments are schematic teaching geometry built for this project, not segmented tissue.</p>
        <p className="small">In this model the planned 10.5 mm osteotomy apex lies ≈ {APEX_TO_CANAL_MM.toFixed(1)} mm from the segmented canal surface. That is a property of one anonymised scan, not a treatment recommendation.</p>
        <h4>Disclaimer</h4>
        <p className="small">Educational visualisation only. Not a substitute for the manufacturer's instructions for use, clinical training, CBCT-based planning or professional judgement. Straumann®, TLC, VeloDrill™, TorcFit™, SLActive® and Roxolid® are trademarks of Institut Straumann AG; this project is independent and not affiliated with or endorsed by Straumann.</p>
        <h4>Privacy</h4>
        <p className="small">No login, no analytics, no personal data. A single local flag remembers that you have seen the intro.</p>
      </div>
    </BottomSheet>
  );
}
