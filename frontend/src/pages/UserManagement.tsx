import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { usersApi, User, CreateUserDto, UpdateUserDto } from '../api/users';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-toastify';

export default function UserManagement() {
	const [showModal, setShowModal] = useState(false);
	const [editingUser, setEditingUser] = useState<User | null>(null);
	const { user: currentUser } = useAuth();
	const queryClient = useQueryClient();

	const { data: users, isLoading } = useQuery({
		queryKey: ['users'],
		queryFn: async () => {
			const response = await usersApi.getAll();
			return response.data || [];
		},
	});

	const deleteMutation = useMutation({
		mutationFn: (id: number) => usersApi.delete(id),
		onSuccess: () => {
			toast.success('User deleted successfully');
			queryClient.invalidateQueries({ queryKey: ['users'] });
		},
		onError: (error: any) => {
			toast.error(error.response?.data?.message || error.message || 'Failed to delete user');
		},
	});

	const handleDelete = (id: number) => {
		if (id === currentUser?.id) {
			toast.error('Cannot delete your own account');
			return;
		}
		if (window.confirm('Are you sure you want to delete this user?')) {
			deleteMutation.mutate(id);
		}
	};

	const handleEdit = (user: User) => {
		setEditingUser(user);
		setShowModal(true);
	};

	const handleNew = () => {
		setEditingUser(null);
		setShowModal(true);
	};

	if (showModal) {
		return (
			<UserModal
				user={editingUser}
				currentUser={currentUser}
				onClose={() => {
					setShowModal(false);
					setEditingUser(null);
				}}
			/>
		);
	}

	return (
		<div className="page-header d-print-none">
			<div className="container-xl">
				<div className="row g-2 align-items-center">
					<div className="col">
						<h2 className="page-title">User Management</h2>
						<div className="text-muted mt-1">Manage Caddy Proxy Manager users and basic auth credentials</div>
					</div>
					<div className="col-auto ms-auto">
						<button className="btn btn-primary" onClick={handleNew}>
							<svg xmlns="http://www.w3.org/2000/svg" className="icon" width="24" height="24" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M12 5l0 14" /><path d="M5 12l14 0" /></svg>
							Add User
						</button>
					</div>
				</div>
			</div>
			<div className="page-body">
				<div className="container-xl">
					<div className="card">
						<div className="table-responsive">
							<table className="table table-vcenter card-table">
								<thead>
									<tr>
										<th>Email</th>
										<th>Name</th>
										<th>Status</th>
										<th>Created</th>
										<th className="w-1">Actions</th>
									</tr>
								</thead>
								<tbody>
									{isLoading ? (
										<tr>
											<td colSpan={5} className="text-center py-4">
												<div className="spinner-border" role="status">
													<span className="visually-hidden">Loading...</span>
												</div>
											</td>
										</tr>
									) : users && users.length > 0 ? (
										users.map((user) => (
											<tr key={user.id}>
												<td>
													{user.email}
													{user.id === currentUser?.id && (
														<span className="badge bg-info text-white ms-2">You</span>
													)}
												</td>
												<td>{user.name || '-'}</td>
												<td>
													{user.is_disabled ? (
														<span className="badge bg-danger text-white">Disabled</span>
													) : (
														<span className="badge bg-success text-white">Active</span>
													)}
													{user.can_manage_caddy && (
														<span className="badge bg-info text-white ms-1">Can Manage</span>
													)}
												</td>
												<td>{new Date(user.created_at).toLocaleDateString()}</td>
												<td>
													<div className="btn-list flex-nowrap">
														<button
															className="btn btn-sm"
															onClick={() => handleEdit(user)}
															aria-label={`Edit ${user.email}`}
														>
															<svg xmlns="http://www.w3.org/2000/svg" className="icon" width="24" height="24" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M7 7h-1a2 2 0 0 0 -2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2 -2v-1" /><path d="M20.385 6.585a2.1 2.1 0 0 0 -2.97 -2.97l-8.415 8.415v3h3l8.415 -8.415z" /><path d="M16 5l3 3" /></svg>
															Edit
														</button>
														{user.id !== currentUser?.id && (
															<button
																className="btn btn-sm btn-danger"
																onClick={() => handleDelete(user.id)}
																aria-label={`Delete ${user.email}`}
															>
																<svg xmlns="http://www.w3.org/2000/svg" className="icon" width="24" height="24" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M4 7l16 0" /><path d="M10 11l0 6" /><path d="M14 11l0 6" /><path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12" /><path d="M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3" /></svg>
																Delete
															</button>
														)}
													</div>
												</td>
											</tr>
										))
									) : (
										<tr>
											<td colSpan={5} className="text-center text-muted py-4">
												<div className="empty-img mb-4">
													<img src="/assets/undraw_empty_street_re_udcc.svg" height="128" alt="No data" />
												</div>
												<p className="empty-title">No users yet</p>
												<p className="empty-subtitle text-muted">
													Get started by creating a new user.
												</p>
												<div className="empty-action">
													<button className="btn btn-primary" onClick={handleNew}>
														<svg xmlns="http://www.w3.org/2000/svg" className="icon" width="24" height="24" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M12 5l0 14" /><path d="M5 12l14 0" /></svg>
														Add your first user
													</button>
												</div>
											</td>
										</tr>
									)}
								</tbody>
							</table>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}

function UserModal({
	user,
	currentUser,
	onClose,
}: {
	user: User | null;
	currentUser: User | null;
	onClose: () => void;
}) {
	const isEditingSelf = !!(user && currentUser && user.id === currentUser.id);
	const [formData, setFormData] = useState<CreateUserDto | UpdateUserDto>({
		email: user?.email || '',
		password: '',
		name: user?.name || '',
		is_disabled: user?.is_disabled || false,
		can_manage_caddy: user?.can_manage_caddy ?? false,
	});
	const [confirmPassword, setConfirmPassword] = useState('');
	const queryClient = useQueryClient();

	const createMutation = useMutation({
		mutationFn: (data: CreateUserDto) => usersApi.create(data),
		onSuccess: () => {
			toast.success('User created successfully');
			queryClient.invalidateQueries({ queryKey: ['users'] });
			onClose();
		},
		onError: (error: any) => {
			toast.error(error.response?.data?.message || error.message || 'Failed to create user');
		},
	});

	const updateMutation = useMutation({
		mutationFn: (data: UpdateUserDto) => usersApi.update(user!.id, data),
		onSuccess: () => {
			toast.success('User updated successfully');
			queryClient.invalidateQueries({ queryKey: ['users'] });
			onClose();
		},
		onError: (error: any) => {
			toast.error(error.response?.data?.message || error.message || 'Failed to update user');
		},
	});

	const handleSubmit = (e: React.FormEvent) => {
		e.preventDefault();
		
		// Validate password for new users or if password is provided
		if (!user && !formData.password) {
			toast.error('Password is required for new users');
			return;
		}
		
		if (formData.password && formData.password !== confirmPassword) {
			toast.error('Passwords do not match');
			return;
		}

		if (formData.password && formData.password.length < 6) {
			toast.error('Password must be at least 6 characters');
			return;
		}

		const data: CreateUserDto | UpdateUserDto = {
			...formData,
			// Only include password if it's provided (for updates, empty means don't change)
			...(formData.password ? { password: formData.password } : {}),
		};

		if (user) {
			updateMutation.mutate(data);
		} else {
			createMutation.mutate(data as CreateUserDto);
		}
	};

	const isLoading = createMutation.isPending || updateMutation.isPending;

	return (
		<div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
			<div className="modal-dialog modal-lg">
				<div className="modal-content">
					<div className="modal-header">
						<h5 className="modal-title">
							{user ? 'Edit User' : 'Add User'}
						</h5>
						<button
							type="button"
							className="btn-close"
							onClick={onClose}
							disabled={isLoading}
							aria-label="Close"
						></button>
					</div>
					<form onSubmit={handleSubmit}>
						<div className="modal-body">
							<div className="mb-3">
								<label className="form-label required" htmlFor="email">Email</label>
								<input
									id="email"
									type="email"
									className="form-control"
									value={formData.email}
									onChange={(e) =>
										setFormData({ ...formData, email: e.target.value })
									}
									placeholder="user@example.com"
									required
									disabled={isLoading}
								/>
							</div>

							<div className="mb-3">
								<label className="form-label" htmlFor="name">Name</label>
								<input
									id="name"
									type="text"
									className="form-control"
									value={formData.name || ''}
									onChange={(e) =>
										setFormData({ ...formData, name: e.target.value })
									}
									placeholder="Display name"
									disabled={isLoading}
								/>
							</div>

							<div className="mb-3">
								<label className="form-label" htmlFor="password">
									{user ? 'New Password (leave blank to keep current)' : 'Password'}
								</label>
								<input
									id="password"
									type="password"
									className="form-control"
									value={formData.password || ''}
									onChange={(e) =>
										setFormData({ ...formData, password: e.target.value })
									}
									placeholder={user ? 'Enter new password' : 'Enter password'}
									required={!user}
									disabled={isLoading}
									minLength={6}
								/>
								{!user && (
									<small className="form-hint">Minimum 6 characters</small>
								)}
							</div>

							{formData.password && (
								<div className="mb-3">
									<label className="form-label" htmlFor="confirmPassword">
										Confirm Password
									</label>
									<input
										id="confirmPassword"
										type="password"
										className="form-control"
										value={confirmPassword}
										onChange={(e) => setConfirmPassword(e.target.value)}
										placeholder="Confirm password"
										disabled={isLoading}
									/>
								</div>
							)}

							{user && (
								<>
									<div className="mb-3">
										<label className="form-check form-switch">
											<input
												className="form-check-input"
												type="checkbox"
												checked={formData.can_manage_caddy ?? false}
												onChange={(e) =>
													setFormData({ ...formData, can_manage_caddy: e.target.checked })
												}
												disabled={isLoading || isEditingSelf}
												aria-label="Allow Caddy Management"
											/>
											<span className="form-check-label">Allow Caddy Management</span>
										</label>
										<small className="form-hint text-muted d-block">
											{isEditingSelf 
												? 'You cannot change this setting for your own account to prevent self-lockout.'
												: 'Allow this user to log into Caddy Proxy Manager. If unchecked, user can only be used for basic authentication on proxy hosts.'}
										</small>
									</div>
									<div className="mb-3">
										<label className="form-check form-switch">
											<input
												className="form-check-input"
												type="checkbox"
												checked={formData.is_disabled || false}
												onChange={(e) =>
													setFormData({ ...formData, is_disabled: e.target.checked })
												}
												disabled={isLoading || isEditingSelf}
												aria-label="Disabled"
											/>
											<span className="form-check-label">Disabled</span>
										</label>
										{isEditingSelf && (
											<small className="form-hint text-muted d-block">
												You cannot disable your own account.
											</small>
										)}
									</div>
								</>
							)}
						</div>
						<div className="modal-footer">
							<button
								type="button"
								className="btn btn-secondary"
								onClick={onClose}
								disabled={isLoading}
							>
								Cancel
							</button>
							<button type="submit" className="btn btn-primary" disabled={isLoading}>
								{isLoading ? (
									<>
										<span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
										Saving...
									</>
								) : user ? (
									'Update'
								) : (
									'Create'
								)}
							</button>
						</div>
					</form>
				</div>
			</div>
		</div>
	);
}

