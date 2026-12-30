import Invite from '../../../components/Invite';
export default async function InvitePage({params}){const {token}=await params;return <Invite token={token}/>;}
