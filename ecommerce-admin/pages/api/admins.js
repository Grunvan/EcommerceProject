import {mongooseConnect} from "@/lib/mongoose";
import {isAdminRequest} from "@/pages/api/auth/[...nextauth]";
import {Admin} from "@/models/Admin";

export default async function handle(req, res) {
  await mongooseConnect();
  if (!(await isAdminRequest(req, res))) return;

  if (req.method === 'POST') {
    const {email} = req.body;
    if (await Admin.findOne({email})) {
      res.status(400).json({message:'Администратор с таким email уже существует!'});
    } else {
      res.json(await Admin.create({email}));
    }
  }

  if (req.method === 'DELETE') {
    const {_id} = req.query;
    await Admin.findByIdAndDelete(_id);
    res.json(true);
  }

  if (req.method === 'GET') {
    res.json( await Admin.find() );
  }
}