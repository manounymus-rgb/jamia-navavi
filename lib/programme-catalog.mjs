export const events = [
  {
    "id": "tibyan-madrasa-2027",
    "name": "TIBYAN",
    "subtitle": "Madrasa Students’ Qur’an Recitation Competition",
    "start": "2027-01-01",
    "end": "2027-01-25",
    "period": "1–25 January 2027",
    "finale": "25 January 2027",
    "cutoff": "2016-01-01",
    "eligibility": "Madrasa students born after 1 January 2016",
    "format": "Online competition",
    "prizes": [
      3333,
      2222,
      1111
    ],
    "encouragement": 313,
    "encouragementCount": 10,
    "art": "/tibyan-quran-art.webp",
    "tab": "TIBYAN Madrasa 2027"
  }
];
export const headers = ["Registration ID","Submitted at (UTC)","Programme","Student name","Age at programme start","Birth-date eligibility","Madrasa","Parent or guardian","Guardian mobile","Correspondence address","Guardian consent","District","State"];
export function todayIST(){return new Date(Date.now()+330*60000).toISOString().slice(0,10);}
export function validDate(s){if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;}
export function ageAt(dob,date){const [y,m,d]=dob.split("-").map(Number);const [Y,M,D]=date.split("-").map(Number);return Y-y-(M<m||(M===m&&D<d)?1:0);}
export function validate(data,event,today=todayIST()){
 if(!data||typeof data!=="object"||Array.isArray(data)||data.consent!==true||data.website!=="")throw new Error("An adult parent or legal guardian must consent.");
 const clean=(k,max,min=1)=>{const v=typeof data[k]==="string"?data[k].trim():"";if(v.length<min||v.length>max||/^[=+@-]/.test(v)||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v))throw new Error("Please check the required participant and guardian details.");return v;};
 const dob=data.dob;if(!validDate(dob)||dob<=event.cutoff||dob>today||dob>event.start)throw new Error("The student must have been born after 1 January 2016 and have a valid date of birth.");
 let phone=typeof data.phone==="string"?data.phone.replace(/[\s()-]/g,""):"";if(phone.startsWith("+91"))phone=phone.slice(3);else if(/^91\d{10}$/.test(phone))phone=phone.slice(2);if(!/^[6-9]\d{9}$/.test(phone))throw new Error("Enter a valid 10-digit Indian guardian mobile number.");
 if(typeof data.requestId!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.requestId))throw new Error("Refresh the page and try again.");
 return {id:"JPR-"+data.requestId.toUpperCase(),name:clean("name",100,2),age:ageAt(dob,event.start),madrasa:clean("madrasa",150,2),guardian:clean("guardian",100,2),phone,address:clean("address",400,5),district:clean("district",100,2),state:clean("state",100,2)};
}
