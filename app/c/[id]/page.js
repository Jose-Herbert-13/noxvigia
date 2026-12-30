import Dashboard from '../../../components/Dashboard';
export default async function CommunityPage({params}){const {id}=await params;return <Dashboard id={id}/>;}
