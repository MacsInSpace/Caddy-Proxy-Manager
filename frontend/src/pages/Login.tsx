import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-toastify';

export default function Login() {
	const [email, setEmail] = useState('');
	const [password, setPassword] = useState('');
	const [loading, setLoading] = useState(false);
	const { login, isAuthenticated } = useAuth();
	const navigate = useNavigate();

	useEffect(() => {
		if (isAuthenticated) {
			navigate('/');
		}
	}, [isAuthenticated, navigate]);

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setLoading(true);

		try {
			await login(email, password);
			toast.success('Login successful');
			navigate('/');
		} catch (error: any) {
			toast.error(error.message || 'Login failed');
		} finally {
			setLoading(false);
		}
	};

	return (
		<div className="page">
			<div className="container-xl">
				<div className="row">
					<div className="col-md-4 offset-md-4">
						<div className="card mt-5">
							<div className="card-body">
								<div className="text-center mb-4">
									<h2 className="card-title">Caddy Proxy Manager</h2>
									<p className="text-muted">Sign in to your account</p>
								</div>
								<form onSubmit={handleSubmit}>
									<div className="mb-3">
										<label className="form-label">Email</label>
										<input
											type="email"
											className="form-control"
											value={email}
											onChange={(e) => setEmail(e.target.value)}
											required
											disabled={loading}
											autoFocus
										/>
									</div>
									<div className="mb-3">
										<label className="form-label">Password</label>
										<input
											type="password"
											className="form-control"
											value={password}
											onChange={(e) => setPassword(e.target.value)}
											required
											disabled={loading}
										/>
									</div>
									<button
										type="submit"
										className="btn btn-primary w-100"
										disabled={loading}
									>
										{loading ? (
											<>
												<span className="spinner-border spinner-border-sm me-2" />
												Logging in...
											</>
										) : (
											'Login'
										)}
									</button>
								</form>
							</div>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}

