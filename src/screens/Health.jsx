import React from 'react';
import { useStore } from '../data/store.jsx';
import HealthPage from './HealthPage.jsx';
export default function Health(){const {state}=useStore();
 return <HealthPage ar={state.lang==='ar'} storageKey="emrHealthRecords.v1" scanHref="#/scan" kids={state.patients.map(p=>({id:p.id,name:p.name,dob:p.dob}))}/>;}
