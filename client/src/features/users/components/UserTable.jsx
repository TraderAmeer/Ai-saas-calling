import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { Search, UserPlus, Edit3, ChevronLeft, ChevronRight, Users, ShieldAlert } from 'lucide-react';
import { userApi } from '../api/userApi';
import { selectCurrentUser } from '../../../app/store/slices/authSlice';
import { hasPermission } from '../../../constants/permissions';
import { formatDate } from '../../../utils/formatters';
import { getErrorMessage } from '../../../utils/error';
import Table, { Thead, Tbody, Tr, Th, Td } from '../../../components/ui/Table';
import Avatar from '../../../components/ui/Avatar';
import RoleBadge from '../../../components/common/RoleBadge';
import StatusBadge from '../../../components/common/StatusBadge';
import Button from '../../../components/ui/Button';
import Select from '../../../components/ui/Select';
import Skeleton from '../../../components/ui/Skeleton';
import EmptyState from '../../../components/ui/EmptyState';
import ErrorState from '../../../components/ui/ErrorState';
import CreateUserModal from './CreateUserModal';
import EditUserModal from './EditUserModal';

export const UserTable = () => {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);

  const currentUser = useSelector(selectCurrentUser);

  const canCreate = hasPermission(currentUser?.role, 'users.create');
  const canUpdate = hasPermission(currentUser?.role, 'users.update');

  const { data, isLoading, isError, error, refetch, isPlaceholderData } = useQuery({
    queryKey: ['users', { page, limit, role: roleFilter, status: statusFilter, search }],
    queryFn: () =>
      userApi.listUsers({
        page,
        limit,
        role: roleFilter || undefined,
        status: statusFilter || undefined,
        search: search || undefined,
      }),
    placeholderData: (previousData) => previousData,
  });

  const users = data?.users || [];
  const pagination = data?.pagination || { total: 0, totalPages: 1, page: 1 };

  return (
    <div className="space-y-4">
      {/* Action Header & Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200/80 shadow-card">
        <div className="flex flex-1 flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {/* Search */}
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by name or email..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full pl-9 pr-3.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-colors"
            />
          </div>

          {/* Role Filter */}
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700 focus:outline-none focus:border-indigo-500"
          >
            <option value="">All Roles</option>
            <option value="owner">Owner</option>
            <option value="admin">Admin</option>
            <option value="manager">Manager</option>
            <option value="agent">Agent</option>
            <option value="viewer">Viewer</option>
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700 focus:outline-none focus:border-indigo-500"
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="pending">Pending</option>
          </select>
        </div>

        {/* Invite Member CTA */}
        {canCreate && (
          <Button
            size="sm"
            onClick={() => setCreateModalOpen(true)}
            leftIcon={UserPlus}
            className="flex-shrink-0"
          >
            Add Member
          </Button>
        )}
      </div>

      {/* Table Content */}
      {isLoading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState message={getErrorMessage(error)} onRetry={refetch} />
      ) : users.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No team members found"
          description={
            search || roleFilter || statusFilter
              ? 'No users match your selected filters. Try resetting search criteria.'
              : 'You have not added any team members to this organization yet.'
          }
          actionText={canCreate ? 'Add Member' : undefined}
          onAction={canCreate ? () => setCreateModalOpen(true) : undefined}
        />
      ) : (
        <div className="space-y-4">
          <Table>
            <Thead>
              <Tr hover={false}>
                <Th>Member</Th>
                <Th>Role</Th>
                <Th>Status</Th>
                <Th>Joined Date</Th>
                <Th className="text-right">Actions</Th>
              </Tr>
            </Thead>
            <Tbody>
              {users.map((user) => (
                <Tr key={user._id}>
                  <Td>
                    <div className="flex items-center gap-3">
                      <Avatar name={user.name} size="sm" />
                      <div>
                        <div className="font-semibold text-slate-900 leading-tight">
                          {user.name}
                          {user._id === currentUser?._id && (
                            <span className="ml-2 text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-normal">
                              You
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400">{user.email}</div>
                      </div>
                    </div>
                  </Td>
                  <Td>
                    <RoleBadge role={user.role} />
                  </Td>
                  <Td>
                    <StatusBadge status={user.status} />
                  </Td>
                  <Td className="text-xs text-slate-500">
                    {formatDate(user.createdAt)}
                  </Td>
                  <Td className="text-right">
                    {canUpdate ? (
                      <button
                        type="button"
                        onClick={() => setSelectedUser(user)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">View Only</span>
                    )}
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>

          {/* Pagination Controls */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 bg-white rounded-xl border border-slate-200/80 text-xs text-slate-500">
              <div>
                Showing{' '}
                <span className="font-medium text-slate-700">
                  {(page - 1) * limit + 1}
                </span>{' '}
                to{' '}
                <span className="font-medium text-slate-700">
                  {Math.min(page * limit, pagination.total)}
                </span>{' '}
                of <span className="font-medium text-slate-700">{pagination.total}</span> members
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  leftIcon={ChevronLeft}
                >
                  Previous
                </Button>
                <span className="text-xs font-medium text-slate-700 px-2">
                  Page {page} of {pagination.totalPages}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                  disabled={page === pagination.totalPages || isPlaceholderData}
                  rightIcon={ChevronRight}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create User Modal */}
      <CreateUserModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
      />

      {/* Edit User Modal */}
      {selectedUser && (
        <EditUserModal
          user={selectedUser}
          isOpen={Boolean(selectedUser)}
          onClose={() => setSelectedUser(null)}
        />
      )}
    </div>
  );
};

export default UserTable;
